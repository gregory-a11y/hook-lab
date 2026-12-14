"""Bound only to IPv4 loopback. No file server, cookies or cross-origin access."""

from __future__ import annotations

import json
import re
import sqlite3
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib.resources import files

from .apify import Problem
from .service import Workspace


class LocalHTTP(ThreadingHTTPServer):
    daemon_threads = True
    # Rebind right after a restart (TIME_WAIT); a second live listener is still refused.
    allow_reuse_address = True

    def __init__(self, service: Workspace, port=0):
        self.service = service
        self.assets = {
            "/": (
                "text/html; charset=utf-8",
                files("hooklab").joinpath("app.html").read_bytes(),
            )
        }
        super().__init__(("127.0.0.1", port), Handler)
        self.host = f"127.0.0.1:{self.server_port}"
        self.origin = "http://" + self.host


class Handler(BaseHTTPRequestHandler):
    server_version = "HookLab"
    sys_version = ""
    timeout = 20

    def log_message(self, *args):
        pass

    def send(self, code, body, mime="application/json"):
        try:
            payload = (
                body
                if isinstance(body, bytes)
                else json.dumps(body, allow_nan=False).encode()
            )
            self.send_response(code)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Cache-Control", "no-store")
            if getattr(self, "cost", None):
                self.send_header("X-Treg-Cost", self.cost)
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header(
                "Content-Security-Policy",
                "default-src 'none'; script-src 'unsafe-inline'; "
                "style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src blob:; "
                "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
            )
            self.end_headers()
            self.wfile.write(payload)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        if self.headers.get("Host") != self.server.host:
            return self.send(
                403, {"error": "Use the local address printed in your terminal."}
            )
        if self.path not in self.server.assets:
            return self.send(404, {"error": "Page not found."})
        mime, body = self.server.assets[self.path]
        self.send(200, body, mime)

    def do_POST(self):
        if (
            self.headers.get("Host") != self.server.host
            or self.headers.get("Origin") != self.server.origin
            or self.headers.get_content_type() != "application/json"
            or self.headers.get("X-Hook-Lab") != "1"
        ):
            return self.send(
                403, {"error": "Only local Hook Lab requests are accepted."}
            )
        if not re.fullmatch("/api/[a-z]+", self.path):
            return self.send(404, {"error": "Unknown operation."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size < 2 or size > 256000:
                raise Problem("Request too large or empty.", 413)
            data = json.loads(self.rfile.read(size))
            if self.path == "/api/video":
                movie, cost = self.server.service.video(
                    data, self.headers.get("X-Workspace", "")
                )
                self.cost = f"{cost:.6f}"
                return self.send(200, movie, "video/mp4")
            value = self.server.service.dispatch(
                self.path[5:], data, self.headers.get("X-Workspace", "")
            )
            self.send(200, value)
        except Problem as e:
            self.send(e.status, {"error": str(e)})
        except (
            ValueError,
            TypeError,
            RecursionError,
            AttributeError,
            KeyError,
            OverflowError,
        ):
            self.send(
                400,
                {
                    "error": "Unexpected input format. Check the fields or the selected run."
                },
            )
        except (OSError, sqlite3.Error):
            self.send(
                500,
                {
                    "error": "Check local storage permissions, available space and your connection."
                },
            )
        except Exception:  # noqa: BLE001 - Keep provider errors and private data off the wire.
            self.send(
                500,
                {
                    "error": "Unable to complete the operation. Restart Hook Lab and try again."
                },
            )


DEFAULT_PORT = 8765


def open_server(service, port):
    """A fixed address by default, so a tab left open works again after a restart."""
    if port:
        return LocalHTTP(service, port)
    try:
        return LocalHTTP(service, DEFAULT_PORT)
    except OSError:
        return LocalHTTP(service, 0)


def serve(service, port=0, launch=True):
    with open_server(service, port) as app:
        print(
            f"\n  FounderOS   /   Hook Lab\n\n  Open {app.origin}/\n"
            "  Keep this window open. Press Ctrl+C to stop.\n",
            flush=True,
        )
        if launch:
            threading.Timer(0.3, webbrowser.open, args=(app.origin + "/",)).start()
        try:
            app.serve_forever()
        except KeyboardInterrupt:
            print("\nHook Lab stopped.")
        finally:
            service.disconnect()
