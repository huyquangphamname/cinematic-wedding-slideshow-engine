#!/usr/bin/env python3
"""Multi-threaded local HTTP server with HTTP 206 Range support for smooth audio/video seeking."""
import os
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class RangeRequestHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            return super().send_head()
        if not os.path.exists(path):
            self.send_error(404, "File not found")
            return None

        range_header = self.headers.get("Range")
        if not range_header:
            return super().send_head()

        m = re.match(r"bytes=(\d*)-(\d*)", range_header.strip())
        if not m:
            return super().send_head()

        try:
            f = open(path, "rb")
        except OSError:
            self.send_error(404, "File not found")
            return None

        fs = os.fstat(f.fileno())
        file_len = fs.st_size
        start_str, end_str = m.groups()
        if start_str == "" and end_str == "":
            f.close()
            self.send_error(416, "Requested Range Not Satisfiable")
            return None
        if start_str == "":
            length = int(end_str)
            start = max(0, file_len - length)
            end = file_len - 1
        else:
            start = int(start_str)
            end = int(end_str) if end_str != "" else file_len - 1

        if start >= file_len or start > end:
            f.close()
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{file_len}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None

        end = min(end, file_len - 1)
        self.range_start = start
        self.range_end = end
        content_len = end - start + 1

        ctype = self.guess_type(path)
        self.send_response(206)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Range", f"bytes {start}-{end}/{file_len}")
        self.send_header("Content-Length", str(content_len))
        self.send_header("Last-Modified", self.date_time_string(fs.st_mtime))
        self.end_headers()
        f.seek(start)
        return f

    def copyfile(self, source, outputfile):
        if hasattr(self, "range_start") and hasattr(self, "range_end"):
            remaining = self.range_end - self.range_start + 1
            del self.range_start
            del self.range_end
            bufsize = 64 * 1024
            try:
                while remaining > 0:
                    chunk = source.read(min(bufsize, remaining))
                    if not chunk:
                        break
                    outputfile.write(chunk)
                    remaining -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass
            return
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    server = ThreadingHTTPServer(("127.0.0.1", port), RangeRequestHandler)
    print(f"Serving threaded HTTP/1.1 with Range support on http://127.0.0.1:{port}/", flush=True)
    server.serve_forever()
