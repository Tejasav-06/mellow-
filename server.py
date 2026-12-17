import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parent
MAX_REQUEST_BYTES = 64 * 1024
ALLOWED_MOODS = {"chill", "happy", "focus", "energy", "melancholy"}
ALLOWED_WEATHER = {"rainy", "sunny", "cloudy", "snowy"}


def load_local_env():
    env_file = ROOT / ".env"
    if not env_file.is_file():
        return

    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip("\"'")
        if key in {"OPENAI_API_KEY", "OPENAI_MODEL", "SPOTIFY_CLIENT_ID"}:
            os.environ.setdefault(key, value)


class AppHandler(SimpleHTTPRequestHandler):
    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise ValueError("Content-Length must be a number.")
        if length < 1 or length > MAX_REQUEST_BYTES:
            raise ValueError("Request body must be between 1 byte and 64 KB.")
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as error:
            raise ValueError("Request body must contain valid JSON.") from error

    def do_GET(self):
        parsed = urlsplit(self.path)
        if parsed.path == "/api/config":
            self.send_json(200, {
                "spotifyClientId": os.environ.get("SPOTIFY_CLIENT_ID", ""),
                "openAiConfigured": bool(os.environ.get("OPENAI_API_KEY")),
            })
            return

        decoded_path = unquote(parsed.path)
        path_parts = Path(decoded_path).parts
        if any(part.startswith(".") for part in path_parts) or decoded_path.endswith("/server.py"):
            self.send_error(404)
            return

        super().do_GET()

    def do_POST(self):
        if urlsplit(self.path).path != "/api/chat":
            self.send_json(404, {"error": "API route not found."})
            return

        api_key = os.environ.get("OPENAI_API_KEY")
        if not api_key:
            self.send_json(503, {"error": "OpenAI is not configured. Add OPENAI_API_KEY to .env and restart the app."})
            return

        try:
            payload = self.read_json()
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
            return

        messages = payload.get("messages") if isinstance(payload, dict) else None
        if not isinstance(messages, list) or not messages or len(messages) > 20:
            self.send_json(400, {"error": "Send between 1 and 20 chat messages."})
            return

        clean_messages = []
        for message in messages:
            if not isinstance(message, dict) or message.get("role") not in {"user", "assistant"}:
                self.send_json(400, {"error": "Each message needs a user or assistant role."})
                return
            content = message.get("content")
            if not isinstance(content, str) or not content.strip() or len(content) > 2000:
                self.send_json(400, {"error": "Each message must contain 1 to 2000 characters."})
                return
            clean_messages.append({"role": message["role"], "content": content.strip()})

        context = payload.get("context", {})
        if not isinstance(context, dict):
            self.send_json(400, {"error": "Context must be an object."})
            return
        mood = context.get("mood", "")
        weather = context.get("weather", "")
        atmosphere = context.get("atmosphere", "")
        if (
            not isinstance(mood, str)
            or mood not in ALLOWED_MOODS
            or not isinstance(weather, str)
            or weather not in ALLOWED_WEATHER
        ):
            self.send_json(400, {"error": "Mood or weather is not supported."})
            return
        if not isinstance(atmosphere, str) or len(atmosphere) > 80:
            self.send_json(400, {"error": "Atmosphere must be a short text value."})
            return

        instructions = (
            "You are mellow, a friendly music companion. Respond naturally to the listener, "
            "then suggest up to two real songs and artists that fit their conversation and context. "
            "Do not claim to play music, know live weather, or have access to their personal data. "
            "Keep the reply concise and empathetic. Current listener context: "
            f"mood={mood}; weather={weather}; atmosphere={atmosphere or 'not specified'}."
        )
        request_body = json.dumps({
            "model": os.environ.get("OPENAI_MODEL", "gpt-4o-mini"),
            "instructions": instructions,
            "input": clean_messages,
        }).encode("utf-8")
        request = Request(
            "https://api.openai.com/v1/responses",
            data=request_body,
            headers={
                "Authorization": "Bearer " + api_key,
                "Content-Type": "application/json",
            },
            method="POST",
        )

        try:
            with urlopen(request, timeout=40) as response:
                result = json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            self.send_json(502, {"error": f"OpenAI returned HTTP {error.code}. Check the API key, model, and account limits."})
            return
        except URLError:
            self.send_json(502, {"error": "Could not reach OpenAI. Check the server's internet connection and try again."})
            return
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(502, {"error": "OpenAI returned an unreadable response."})
            return

        if not isinstance(result, dict) or not isinstance(result.get("output"), list):
            self.send_json(502, {"error": "OpenAI returned an unexpected response."})
            return
        answer = "\n".join(
            part.get("text", "")
            for item in result.get("output", [])
            if isinstance(item, dict) and item.get("type") == "message"
            for part in item.get("content", [])
            if isinstance(part, dict) and part.get("type") == "output_text"
        ).strip()
        if not answer:
            self.send_json(502, {"error": "OpenAI returned no text. Please try again."})
            return
        self.send_json(200, {"reply": answer})


def main():
    load_local_env()
    handler = partial(AppHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 8000), handler)
    print("mellow is running at http://127.0.0.1:8000")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping mellow.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
