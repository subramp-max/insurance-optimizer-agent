'use client';

import { useCallback, useMemo, useState } from 'react';
import { HumanMessage } from '@langchain/core/messages';
import { useStream } from '@langchain/langgraph-sdk/react';
import { Shield, Send, Bot, User } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { TokenVaultInterruptHandler } from '@/components/TokenVaultInterruptHandler';

const apiUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? (typeof window !== 'undefined' ? window.location.origin : '')}/api/chat`;

function messageContentToString(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((c) => {
      if (typeof c === 'object' && c !== null && 'type' in c && (c as { type: string }).type === 'text') {
        return String((c as { text?: string }).text ?? '');
      }
      return '';
    })
    .join('');
}

export default function ChatWindow({ userId }: { userId: string }) {
  const [input, setInput] = useState('');

  const stream = useStream({
    apiUrl,
    assistantId: 'agent',
  });

  const { messages, submit, interrupt, isLoading } = stream;

  const onResumeInterrupt = useCallback(() => {
    void submit(null, { command: { resume: true } });
  }, [submit]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const text = input.trim();
      if (!text) return;
      void submit(
        { messages: [new HumanMessage(text)] },
        {
          config: {
            configurable: {
              userId,
            },
          },
        },
      );
      setInput('');
    },
    [input, submit, userId],
  );

  const suggestedQuestions = useMemo(
    () => [
      'Compare my current policy to a few quotes for my state.',
      'What coverage gaps should I worry about?',
      'Find the cheapest plan with the same liability limits as my policy.',
    ],
    [],
  );

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto w-full px-4 py-4">
      <div className="text-center mb-4">
        <div className="flex items-center justify-center gap-2 mb-1">
          <Shield className="h-7 w-7 text-blue-600" />
          <h1 className="text-2xl font-semibold">Insurance Optimizer</h1>
        </div>
        <p className="text-sm text-gray-600">
          Ask for comparisons, quotes, and recommendations. Upload a bill first if you have not yet.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto border rounded-lg bg-white dark:bg-gray-950 p-4 space-y-4 min-h-0">
        {messages.length === 0 && (
          <div className="text-center py-8 text-gray-600">
            <Bot className="h-10 w-10 mx-auto mb-3 text-blue-500" />
            <p className="mb-4">Try one of these to get started:</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {suggestedQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="text-xs px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700"
                  onClick={() => {
                    setInput(q);
                    void submit(
                      { messages: [new HumanMessage(q)] },
                      {
                        config: {
                          configurable: { userId },
                        },
                      },
                    );
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => {
          const role = m.type === 'human' ? 'user' : 'assistant';
          const text = messageContentToString(m.content);
          if (!text.trim()) return null;
          return (
            <div
              key={m.id ?? `${role}-${text.slice(0, 40)}`}
              className={`flex gap-3 ${role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`flex gap-2 max-w-[85%] ${role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                    role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200'
                  }`}
                >
                  {role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>
                <div
                  className={`rounded-lg px-3 py-2 text-sm prose prose-sm dark:prose-invert max-w-none ${
                    role === 'user'
                      ? 'bg-blue-600 text-white prose-p:my-1'
                      : 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100'
                  }`}
                >
                  {role === 'assistant' ? (
                    <ReactMarkdown>{text}</ReactMarkdown>
                  ) : (
                    <p className="whitespace-pre-wrap">{text}</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        <TokenVaultInterruptHandler interrupt={interrupt} onFinish={onResumeInterrupt} />
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about coverage, savings, or quotes..."
          className="flex-1 border rounded-md px-3 py-2 text-sm bg-white dark:bg-gray-950"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="inline-flex items-center gap-1 px-4 py-2 rounded-md bg-blue-600 text-white text-sm disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Send
        </button>
      </form>
    </div>
  );
}
