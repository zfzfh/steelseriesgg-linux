//! `ssgg-gui`: SteelSeries GG desktop interface in a native window (feature `desktop`).
//!
//! Runs the local loopback server from `steelseries_gg::gui` on 127.0.0.1 and points a webview at it:
//! WebView2 on Windows, WebKitGTK on Linux (GTK selects Wayland or X11 automatically). Pass `--browser`
//! to open the interface in the system browser instead of a native window, or `--port <N>` to pick a port.

// A console window would sit next to the app when launched from a shortcut.
#![cfg_attr(windows, windows_subsystem = "windows")]

use std::time::Duration;

use anyhow::{Context, Result};
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoop};
use tao::platform::run_return::EventLoopExtRunReturn;
use tao::window::WindowBuilder;
use tracing::{error, info};
use wry::{NewWindowResponse, WebViewBuilder};

use steelseries_gg::config::Config;
use steelseries_gg::devices::DeviceManager;
use steelseries_gg::gui::{open_first_headset, open_first_keyboard, open_first_mouse, serve_desktop};

/// The page, or a `blob:` URL the page made itself (the "Save a copy" download). Anything else stays out of a
/// window that holds the live-lighting token.
fn is_own_origin(uri: &str, origin: &str) -> bool {
    let uri = uri.strip_prefix("blob:").unwrap_or(uri);
    uri.strip_prefix(origin)
        .is_some_and(|rest| rest.is_empty() || rest.starts_with(['/', '?', '#']))
}

struct LaunchArgs {
    browser: bool,
    port: u16,
}

fn parse_args() -> LaunchArgs {
    let mut args = std::env::args().skip(1);
    let mut browser = false;
    let mut port = 0u16;
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--browser" => browser = true,
            "--port" => {
                if let Some(val) = args.next()
                    && let Ok(parsed) = val.parse::<u16>()
                {
                    port = parsed;
                }
            }
            _ => {}
        }
    }
    LaunchArgs { browser, port }
}

fn open_in_browser(url: &str) {
    #[cfg(target_os = "linux")]
    let _ = std::process::Command::new("xdg-open").arg(url).spawn();
    #[cfg(target_os = "windows")]
    let _ = std::process::Command::new("cmd").args(["/C", "start", "", url]).spawn();
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg(url).spawn();
}

fn main() -> Result<()> {
    let launch = parse_args();
    tracing::subscriber::set_global_default(tracing_subscriber::FmtSubscriber::new())
        .context("could not install the log subscriber")?;

    // The event loop must own the main thread (GTK requires it), so no `#[tokio::main]`.
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .context("could not start the async runtime")?;

    let mut manager = DeviceManager::new().context("could not enumerate devices")?;
    if let Ok(config) = Config::load() {
        manager.set_device_override(config.device);
    }
    let keyboard = open_first_keyboard(&manager);
    let headset = open_first_headset(&manager);
    let mouse = open_first_mouse(&manager);

    let listener = runtime
        .block_on(tokio::net::TcpListener::bind(("127.0.0.1", launch.port)))
        .context("could not bind a loopback port")?;
    let port = listener.local_addr()?.port();
    let origin = format!("http://127.0.0.1:{port}");
    info!("SteelSeries GG UI at {origin}");

    if launch.browser {
        open_in_browser(&format!("{origin}/"));
        runtime.block_on(async move {
            tokio::select! {
                res = serve_desktop(listener, Some(manager), keyboard, headset, mouse) => {
                    if let Err(e) = res {
                        error!("editor server stopped: {e}");
                    }
                }
                _ = tokio::signal::ctrl_c() => {
                    info!("shutting down ssgg-gui");
                }
            }
        });
        return Ok(());
    }

    runtime.spawn(async move {
        if let Err(e) = serve_desktop(listener, Some(manager), keyboard, headset, mouse).await {
            error!("editor server stopped: {e}");
        }
    });

    let mut event_loop = EventLoop::new();
    let window = WindowBuilder::new()
        .with_title("SteelSeries GG — Linux (ssgg)")
        .with_inner_size(LogicalSize::new(1440.0, 920.0))
        .with_min_inner_size(LogicalSize::new(1024.0, 680.0))
        .build(&event_loop)
        .context("could not create the window")?;

    let builder = WebViewBuilder::new()
        .with_url(format!("{origin}/"))
        .with_navigation_handler(move |uri| is_own_origin(&uri, &origin))
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        // wry turns devtools on in debug builds; they would show the token.
        .with_devtools(false);
    // `build(&window)` is X11-only on Linux; the GTK container works on Wayland and X11.
    #[cfg(target_os = "linux")]
    let _webview = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        let vbox = window.default_vbox().context("the window has no GTK container")?;
        builder.build_gtk(vbox)
    }
    .context("could not create the webview")?;
    #[cfg(not(target_os = "linux"))]
    let _webview = builder.build(&window).context("could not create the webview")?;

    event_loop.run_return(|event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        if let Event::WindowEvent {
            event: WindowEvent::CloseRequested,
            ..
        } = event
        {
            *control_flow = ControlFlow::Exit;
        }
    });

    // Drops the device handles with the server task; the HID writes in flight are short.
    runtime.shutdown_timeout(Duration::from_secs(2));
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::is_own_origin;

    const ORIGIN: &str = "http://127.0.0.1:8765";

    #[test]
    fn only_the_own_origin_and_its_blobs_are_allowed() {
        assert!(is_own_origin("http://127.0.0.1:8765/", ORIGIN));
        assert!(is_own_origin("http://127.0.0.1:8765", ORIGIN));
        assert!(is_own_origin("http://127.0.0.1:8765/api/status?x=1", ORIGIN));
        assert!(is_own_origin("blob:http://127.0.0.1:8765/1b2c", ORIGIN));

        assert!(!is_own_origin("http://127.0.0.1:87650/", ORIGIN));
        assert!(!is_own_origin("http://127.0.0.1:8765.evil.example/", ORIGIN));
        assert!(!is_own_origin("http://127.0.0.1:8765@evil.example/", ORIGIN));
        assert!(!is_own_origin("https://example.com/", ORIGIN));
        assert!(!is_own_origin("blob:https://example.com/1b2c", ORIGIN));
        assert!(!is_own_origin("file:///etc/passwd", ORIGIN));
    }
}
