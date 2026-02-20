'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';

type Provider = 'gemini' | 'claude';

type Character = {
  id: string;
  name: string;
  vibe: string;
  backstory: string;
  style: string;
};

type Message = {
  role: 'user' | 'assistant';
  content: string;
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001';

export default function Home() {
  const [provider, setProvider] = useState<Provider>('gemini');
  const [characters, setCharacters] = useState<Character[]>([]);
  const [characterId, setCharacterId] = useState<string>('');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadCharacters = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/characters`);
        if (!response.ok) {
          throw new Error('Failed to load characters.');
        }
        const data = (await response.json()) as Character[];
        setCharacters(data);
        setCharacterId(data[0]?.id ?? '');
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Failed to load characters.');
      }
    };

    void loadCharacters();
  }, []);

  const selectedCharacter = useMemo(
    () => characters.find((item) => item.id === characterId),
    [characters, characterId],
  );

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || !characterId || loading) {
      return;
    }

    const nextMessages: Message[] = [...messages, { role: 'user', content: message }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider,
          characterId,
          message,
          history: nextMessages.slice(0, -1),
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? 'Chat request failed.');
      }

      const data = (await response.json()) as { reply: string };
      setMessages((current) => [...current, { role: 'assistant', content: data.reply }]);
    } catch (chatError) {
      setError(chatError instanceof Error ? chatError.message : 'Chat request failed.');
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
          <p className="subtitle">Romantic Hinglish character chat (non-explicit)</p>

          <label>
            Provider
            <select value={provider} onChange={(event) => setProvider(event.target.value as Provider)}>
              <option value="gemini">Gemini</option>
              <option value="claude">Claude</option>
            </select>
          </label>

          <label>
            Character
            <select value={characterId} onChange={(event) => setCharacterId(event.target.value)}>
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
              <p>{selectedCharacter.backstory}</p>
            </article>
          )}
        </section>

        <section className="chat-panel">
          <div className="messages">
            {messages.length === 0 ? (
              <p className="empty-state">
                Start with something like: <em>&quot;Aaj ka din kaafi hectic tha.&quot;</em>
              </p>
            ) : (
              messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={`message ${message.role}`}>
                  <strong>{message.role === 'user' ? 'You' : selectedCharacter?.name ?? 'Character'}</strong>
                  <pre>{message.content}</pre>
                </div>
              ))
            )}
          </div>

          <form onSubmit={onSubmit} className="composer">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Type your message in Hinglish..."
              disabled={loading || !characterId}
            />
            <button type="submit" disabled={loading || !characterId || !input.trim()}>
              {loading ? 'Sending...' : 'Send'}
            </button>
          </form>
          {error && <p className="error">{error}</p>}
        </section>
      </main>
    </div>
  );
}
