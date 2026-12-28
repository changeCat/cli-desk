# Changelog

## 1.1.1 — 2026-12-28

- Locate the host Claude CLI without starting it at launch. Show the resolved path in settings and run the version check on demand.
- Load the official Agent SDK on the first send. Limit backend resources to the worker, SDK module and third-party notices.

## 1.1.0 — 2026-12-25

- Use Claude Agent SDK 0.3.358 and read the project model list from each active query without starting a separate CLI process.
- Add model shortcuts and optional reasoning effort to defaults, new chats and existing conversations. Keep manual model IDs and the option to use CLI settings.
- Show the selected model in the conversation header and the model reported by Claude Code beside each new reply.
- Validate model preferences before saving and explain how to recover from unsupported models or effort levels.
- Keep desktop setup on the locked Tauri version and update audited dependencies including DOMPurify and the MCP SDK.

## 1.0.0 — 2026-09-17

- Publish the first standalone CLI Desk release for Windows x64 and macOS Apple Silicon.
- Use Tauri 2 with the system WebView and a checksum-verified private Node.js runtime; continue calling the user's installed Claude CLI through the official Agent SDK.
- Provide separate conversations, streaming Markdown, tool approvals, questions, cancellation, resume, drafts, search and Markdown export.
- Support existing project work folders, per-conversation model IDs, configurable Enter/Shift+Enter sending and bounded concurrent conversations.
- Store local history with atomic writes and recovery backups; manage archived conversations with restore and permanent deletion.
- Include tray lifecycle, secure private stdio IPC, restricted Tauri capabilities and Windows/macOS installer builds.
