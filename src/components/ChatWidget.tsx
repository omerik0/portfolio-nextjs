"use client";

import { useEffect, useRef, useState } from "react";
import { Chat } from "./Chat";

/** A round button in the bottom-right corner that opens and closes the chat window. */
export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // When the window opens, put the cursor in the question box.
  // While it is open, Esc closes it.
  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  return (
    <>
      {/* The window stays in the page when closed (only hidden), so the conversation is kept. */}
      <div
        id="chat-window"
        role="dialog"
        aria-label="Chat"
        hidden={!isOpen}
        className="fixed right-4 bottom-24 left-4 z-50 flex max-h-[70vh] flex-col rounded-xl border border-zinc-300 bg-white text-zinc-900 shadow-xl sm:left-auto sm:w-96"
      >
        <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
          <h2 className="text-lg font-semibold">Chat</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setIsOpen(false)}
            className="rounded-md px-2 text-xl leading-none"
          >
            ×
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col p-4">
          <Chat inputRef={inputRef} />
        </div>
      </div>

      <button
        type="button"
        aria-label={isOpen ? "Close chat" : "Open chat"}
        aria-expanded={isOpen}
        aria-controls="chat-window"
        onClick={() => setIsOpen(!isOpen)}
        className="fixed right-4 bottom-4 z-50 flex h-16 w-16 items-center justify-center rounded-full bg-zinc-900 text-2xl text-white shadow-lg"
      >
        {isOpen ? "×" : "?"}
      </button>
    </>
  );
}
