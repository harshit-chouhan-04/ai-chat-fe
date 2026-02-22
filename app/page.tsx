"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Provider = "gemini" | "claude" | "deepseek-v3-0324" | "nous-hermes";

type Character = {
  id: string;
  name: string;
  vibe: string;
  backstory: string;
  style: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  scene?: string;
};

type ParsedAssistantMessage = {
  scene: string;
  dialogue: string;
};

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

function parseAssistantMessage(content: string): ParsedAssistantMessage {
  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const sceneLine = lines.find((line) => line.startsWith("[Scene]")) ?? "";
  const dialogueLine =
    lines.find((line) => !line.startsWith("[Scene]")) ?? content;

  return {
    scene: sceneLine.replace(/^\[Scene\]\s*/i, ""),
    dialogue: dialogueLine,
  };
}

export default function Home() {
  const [provider, setProvider] = useState<Provider>("deepseek-v3-0324");
  const [characters, setCharacters] = useState<Character[]>([]);
  const [characterId, setCharacterId] = useState<string>("");
  const [sceneDetails, setSceneDetails] = useState("");
  const [structuredInput, setStructuredInput] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const loadCharacters = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/characters`);
        if (!response.ok) {
          throw new Error("Failed to load characters.");
        }
        const data = (await response.json()) as Character[];
        setCharacters(data);
        setCharacterId(data[0]?.id ?? "");
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load characters.",
        );
      }
    };

    void loadCharacters();
  }, []);

  const selectedCharacter = useMemo(
    () => characters.find((item) => item.id === characterId),
    [characters, characterId],
  );
  const followupChips = useMemo(() => {
    const name = selectedCharacter?.name ?? "tum";

    if (messages.length === 0) {
      return [
        "Aaj ka din kaafi hectic tha, thoda mood light karo na.",
        `${name}, tumhari vibe aaj kaafi achhi lag rahi hai.`,
      ];
    }

    return [
      "Thoda aur bolo... tum kya feel kar rahe ho abhi?",
      "Acha, ab scene ko thoda filmy bana do.",
    ];
  }, [messages.length, selectedCharacter?.name]);

  useEffect(() => {
    const node = messagesRef.current;
    if (!node) return;

    requestAnimationFrame(() => {
      node.scrollTo({
        top: node.scrollHeight,
        behavior: "smooth",
      });
    });
  }, [messages, loading]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const dialogue = input.trim();
    const scene = sceneDetails.trim();
    if (!dialogue || !characterId || loading) {
      return;
    }

    const nextMessages: Message[] = [
      ...messages,
      {
        role: "user",
        content: dialogue,
        scene: structuredInput ? scene : undefined,
      },
    ];
    const historyPayload = nextMessages.slice(0, -1).map((item) => ({
      role: item.role,
      content: item.scene
        ? `[Scene] ${item.scene}\nYou: "${item.content}"`
        : item.content,
    }));

    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          provider,
          characterId,
          message: dialogue,
          sceneDetails: structuredInput ? scene : "",
          history: historyPayload,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(body.message ?? "Chat request failed.");
      }

      const data = (await response.json()) as { reply: string };
      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply },
      ]);
    } catch (chatError) {
      setError(
        chatError instanceof Error ? chatError.message : "Chat request failed.",
      );
      setMessages((current) => current.slice(0, -1));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <main className="shell">
        <section className="sidebar">
          <h1>DilSe Chat</h1>
          <p className="subtitle">
            Romantic Hinglish character chat (non-explicit)
          </p>

          <label>
            Provider
            <select
              value={provider}
              onChange={(event) => setProvider(event.target.value as Provider)}
            >
              <option value="gemini">Gemini</option>
              <option value="claude">Claude</option>
              <option value="deepseek-v3-0324">DeepSeek V3 0324</option>
              <option value="nous-hermes">Nous Hermes Llama 3.1 405B</option>
            </select>
          </label>

          <label>
            Character
            <select
              value={characterId}
              onChange={(event) => setCharacterId(event.target.value)}
            >
              {characters.map((character) => (
                <option key={character.id} value={character.id}>
                  {character.name}
                </option>
              ))}
            </select>
          </label>

          {selectedCharacter && (
            <article className="character-card">
              <h2>{selectedCharacter.name}</h2>
              <p>{selectedCharacter.vibe}</p>
            </article>
          )}
        </section>

        <section className="chat-panel">
          <div className="messages" ref={messagesRef}>
            {messages.length === 0 ? (
              <p className="empty-state">
                Start with something like:{" "}
                <em>&quot;Aaj ka din kaafi hectic tha.&quot;</em>
              </p>
            ) : (
              <>
                {messages.map((message, index) => {
                  const parsed =
                    message.role === "assistant"
                      ? parseAssistantMessage(message.content)
                      : null;

                  return (
                    <div
                      key={`${message.role}-${index}`}
                      className={`message ${message.role}`}
                    >
                      <strong>
                        {message.role === "user"
                          ? "You"
                          : (selectedCharacter?.name ?? "Character")}
                      </strong>
                      {(message.role === "assistant" && parsed) ||
                      (message.role === "user" && message.scene) ? (
                        <div className="assistant-content">
                          <p className="scene-line">
                            {message.role === "assistant"
                              ? parsed?.scene
                              : message.scene}
                          </p>
                          <p className="dialogue-line">
                            {message.role === "assistant"
                              ? parsed?.dialogue
                              : message.content}
                          </p>
                        </div>
                      ) : (
                        <pre>{message.content}</pre>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>

          <div className="followup-chips" aria-label="Quick follow-up suggestions">
            {followupChips.map((chip) => (
              <button
                key={chip}
                type="button"
                className="chip-button"
                onClick={() => setInput(chip)}
                disabled={loading || !characterId}
                title={chip}
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="composer">
            <div className="composer-main">
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={
                  structuredInput
                    ? "Dialogue line: tumse baat karke sukoon milta hai."
                    : "Type your message in Hinglish..."
                }
                disabled={loading || !characterId}
                style={{ width: "100%" }}
              />
              {structuredInput && (
                <input
                  value={sceneDetails}
                  onChange={(event) => setSceneDetails(event.target.value)}
                  placeholder="Action/scene line: balcony pe halki barish, soft music..."
                  disabled={loading || !characterId}
                />
              )}
            </div>
            <button
              type="button"
              className="toggle-button"
              onClick={() => setStructuredInput((current) => !current)}
            >
              {structuredInput ? "Simple Input" : "Action + Dialogue"}
            </button>
            <button
              type="submit"
              disabled={loading || !characterId || !input.trim()}
            >
              {loading ? "Sending..." : "Send"}
            </button>
          </form>
          {error && <p className="error">{error}</p>}
        </section>
      </main>
    </div>
  );
}
