# mellow

A small, local-first music discovery app with an OpenAI-powered companion and Spotify catalog search.

## Run locally

1. Install Python 3.9 or newer.
2. Copy `.env.example` to `.env`.
3. Add an OpenAI API key to `OPENAI_API_KEY`.
4. Create a Spotify app in the Spotify Developer Dashboard. Add this exact redirect URI to its settings: `http://127.0.0.1:8000/`. Put its client ID in `SPOTIFY_CLIENT_ID`.
5. From PowerShell in this folder, run `& "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" .\server.py`, then open `http://127.0.0.1:8000/`. If Python is already on your PATH, `python server.py` also works.
6. Select **Connect Spotify** to authorize catalog search.

The Spotify client ID is public and the app uses Spotify's Authorization Code with PKCE flow. The OpenAI key stays on the local server and is never sent to the browser. The embedded Spotify player is controlled by Spotify and may require a Spotify account or Premium features depending on the track and region.

This prototype does not include user accounts, cloud hosting, persistent chat history, or a live weather provider. Weather is selected in the app or inferred from chat text.
