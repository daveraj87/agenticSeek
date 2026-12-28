import React, { useState, useEffect, useRef, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import axios from "axios";
import "./App.css";
import { ThemeToggle } from "./components/ThemeToggle";
import { ResizableLayout } from "./components/ResizableLayout";
import { ScreenshotLibrary } from "./components/ScreenshotLibrary";
import { useTheme } from "./contexts/ThemeContext";
import { replyText, isRepeatReply } from "./replies";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
console.log("Using backend URL:", BACKEND_URL);
// The online build has no server, so it offers the screenshot library only.
const HAS_SERVER = Boolean(BACKEND_URL);

const EXAMPLES = [
  { title: "Research something", text: "Search the web for the best note-taking apps and summarise them" },
  { title: "Save a note", text: "Write my ideas for this week into a file called ideas.txt" },
  { title: "Find a file", text: "Find the files in my work folder that mention invoices" },
];

function App() {
  const { isDark } = useTheme();
  const [page, setPage] = useState("screenshots");
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentView, setCurrentView] = useState("blocks");
  const [responseData, setResponseData] = useState(null);
  const [isOnline, setIsOnline] = useState(false);
  const [status, setStatus] = useState("Agents ready");
  const [expandedReasoning, setExpandedReasoning] = useState(new Set());
  const messagesEndRef = useRef(null);

  const fetchLatestAnswer = useCallback(async () => {
    try {
      const res = await axios.get(`${BACKEND_URL}/latest_answer`);
      const data = res.data;

      updateData(data);
      const content = replyText(data.answer, data.blocks);
      if (!content) {
        return;
      }
      const reply = {
        type: "agent",
        content,
        reasoning: data.reasoning,
        agentName: data.agent_name,
        status: data.status,
        uid: data.uid,
      };
      setMessages((prev) =>
        isRepeatReply(prev, reply) ? prev : [...prev, reply]
      );
      setStatus(data.status);
    } catch (error) {
      console.error("Error fetching latest answer:", error);
    }
  }, []);

  useEffect(() => {
    if (!HAS_SERVER) return undefined;
    const intervalId = setInterval(() => {
      checkHealth();
      fetchLatestAnswer();
      fetchScreenshot();
    }, 3000);
    return () => clearInterval(intervalId);
  }, [fetchLatestAnswer]);

  const checkHealth = async () => {
    try {
      await axios.get(`${BACKEND_URL}/health`);
      setIsOnline(true);
      console.log("System is online");
    } catch {
      setIsOnline(false);
      console.log("System is offline");
    }
  };

  const fetchScreenshot = async () => {
    try {
      const timestamp = new Date().getTime();
      const res = await axios.get(
        `${BACKEND_URL}/screenshots/updated_screen.png?timestamp=${timestamp}`,
        {
          responseType: "blob",
        }
      );
      console.log("Screenshot fetched successfully");
      const imageUrl = URL.createObjectURL(res.data);
      setResponseData((prev) => {
        if (prev?.screenshot && prev.screenshot !== "placeholder.png") {
          URL.revokeObjectURL(prev.screenshot);
        }
        return {
          ...prev,
          screenshot: imageUrl,
          screenshotTimestamp: new Date().getTime(),
        };
      });
    } catch (err) {
      console.error("Error fetching screenshot:", err);
      setResponseData((prev) => ({
        ...prev,
        screenshot: "placeholder.png",
        screenshotTimestamp: new Date().getTime(),
      }));
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages]);

  const toggleReasoning = (messageIndex) => {
    setExpandedReasoning((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(messageIndex)) {
        newSet.delete(messageIndex);
      } else {
        newSet.add(messageIndex);
      }
      return newSet;
    });
  };

  const updateData = (data) => {
    setResponseData((prev) => ({
      ...prev,
      blocks: data.blocks || prev?.blocks || null,
      done: data.done,
      answer: data.answer,
      agent_name: data.agent_name,
      status: data.status,
      uid: data.uid,
    }));
  };

  const handleStop = async (e) => {
    e.preventDefault();
    checkHealth();
    setIsLoading(false);
    setError(null);
    try {
      await axios.get(`${BACKEND_URL}/stop`);
      setStatus("Requesting stop...");
    } catch (err) {
      console.error("Error stopping the agent:", err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    checkHealth();
    if (!query.trim()) {
      console.log("Empty query");
      return;
    }
    setMessages((prev) => [...prev, { type: "user", content: query }]);
    setIsLoading(true);
    setError(null);

    try {
      console.log("Sending query:", query);
      setQuery("");
      const res = await axios.post(`${BACKEND_URL}/query`, {
        query,
        tts_enabled: false,
      });
      console.log("Response:", res.data);
      const data = res.data;
      updateData(data);
    } catch (err) {
      console.error("Error:", err);
      setError("Failed to process query.");
      setMessages((prev) => [
        ...prev,
        { type: "error", content: "Error: Unable to get a response." },
      ]);
    } finally {
      console.log("Query completed");
      setIsLoading(false);
    }
  };

  const handleGetScreenshot = async () => {
    try {
      setCurrentView("screenshot");
    } catch (err) {
      setError("Browser not in use");
    }
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-brand">
          <div className="logo-container">
            <img
              src={isDark ? "/branding/svg/icon-dark.svg" : "/branding/svg/icon.svg"}
              alt="Save It Somewhere"
              className="logo-icon"
            />
          </div>
          <div className="brand-text">
            <h1>Save It Somewhere</h1>
          </div>
        </div>
        <div className="header-actions">
          {HAS_SERVER && (
            <nav className="view-tabs" aria-label="Sections">
              {[["screenshots", "Screenshots"], ["ask", "Ask"]].map(([id, label]) => (
                <button type="button" key={id} aria-pressed={page === id} onClick={() => setPage(id)}>
                  {label}
                </button>
              ))}
            </nav>
          )}
          {page === "ask" && (
            <div className={`status-indicator ${isOnline ? "online" : "offline"}`}>
              <div className="status-dot"></div>
              <span>{isOnline ? "Ready" : "Not connected"}</span>
            </div>
          )}
          <div>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="main">
        {page === "screenshots" && <ScreenshotLibrary />}
        {page === "ask" && (() => {
          const chat = (
          <div className={`chat-section ${messages.length === 0 ? "empty" : ""}`}>
            {messages.length === 0 ? (
              <div className="welcome">
                <h2>
                  What can I help you with<span className="dot">?</span>
                </h2>
                <p>Type it in your own words, or start with one of these.</p>
                <div className="examples">
                  {EXAMPLES.map((example) => (
                    <button
                      type="button"
                      key={example.title}
                      className="example"
                      onClick={() => setQuery(example.text)}
                    >
                      <strong>{example.title}</strong>
                      <span>{example.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="messages">
                {messages.map((msg, index) => (
                  <div
                    key={index}
                    className={`message ${
                      msg.type === "user"
                        ? "user-message"
                        : msg.type === "agent"
                        ? "agent-message"
                        : "error-message"
                    }`}
                  >
                    <div className="message-header">
                      {msg.type === "agent" && (
                        <span className="agent-name">{msg.agentName}</span>
                      )}
                      {msg.type === "agent" &&
                        msg.reasoning &&
                        expandedReasoning.has(index) && (
                          <div className="reasoning-content">
                            <ReactMarkdown>{msg.reasoning}</ReactMarkdown>
                          </div>
                        )}
                      {msg.type === "agent" && (
                        <button
                          className="reasoning-toggle"
                          onClick={() => toggleReasoning(index)}
                          title={
                            expandedReasoning.has(index)
                              ? "Hide reasoning"
                              : "Show reasoning"
                          }
                        >
                          {expandedReasoning.has(index) ? "▼" : "▶"} Reasoning
                        </button>
                      )}
                    </div>
                    <div className="message-content">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
            {isLoading && <div className="notice">{status}</div>}
            {!isOnline && (
              <p className="notice">
                The AI isn't connected yet, so messages can't be sent.
              </p>
            )}
            <form onSubmit={handleSubmit} className="input-form">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask for anything..."
                aria-label="Your message"
                disabled={isLoading}
              />
              <div className="action-buttons">
                <button
                  type="submit"
                  disabled={isLoading || !isOnline || !query.trim()}
                  className="icon-button send-button"
                  aria-label="Send message"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M22 2L11 13M22 2L15 22L11 13M22 2L2 9L11 13"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                {isLoading && (
                <button
                  type="button"
                  onClick={handleStop}
                  className="icon-button stop-button"
                  aria-label="Stop processing"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect
                      x="6"
                      y="6"
                      width="12"
                      height="12"
                      fill="currentColor"
                      rx="2"
                    />
                  </svg>
                </button>
                )}
              </div>
            </form>
          </div>
          );
          const hasSteps = Object.values(responseData?.blocks || {}).length > 0;
          if (!hasSteps && !isLoading && !error) return chat;
          return (
            <ResizableLayout initialLeftWidth={55}>
              {chat}
          <div className="computer-section">
            <h2>What it's doing</h2>
            <div className="view-selector">
              <button
                className={currentView === "blocks" ? "active" : ""}
                onClick={() => setCurrentView("blocks")}
              >
                Steps
              </button>
              <button
                className={currentView === "screenshot" ? "active" : ""}
                onClick={
                  responseData?.screenshot
                    ? () => setCurrentView("screenshot")
                    : handleGetScreenshot
                }
              >
                Web page
              </button>
            </div>
            <div className="content">
              {error && <p className="error">{error}</p>}
              {currentView === "blocks" ? (
                <div className="blocks">
                  {responseData &&
                  responseData.blocks &&
                  Object.values(responseData.blocks).length > 0 ? (
                    Object.values(responseData.blocks).map((block, index) => (
                      <div key={index} className="block">
                        <p className="block-tool">Tool: {block.tool_type}</p>
                        <pre>{block.block}</pre>
                        <p className="block-feedback">
                          Feedback: {block.feedback}
                        </p>
                        {block.success ? (
                          <p className="block-success">Success</p>
                        ) : (
                          <p className="block-failure">Failure</p>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="block">
                      <p className="block-tool">Tool: No tool in use</p>
                      <pre>No file opened</pre>
                    </div>
                  )}
                </div>
              ) : (
                <div className="screenshot">
                  <img
                    src={responseData?.screenshot || "placeholder.png"}
                    alt="Screenshot"
                    onError={(e) => {
                      e.target.src = "placeholder.png";
                      console.error("Failed to load screenshot");
                    }}
                    key={responseData?.screenshotTimestamp || "default"}
                  />
                </div>
              )}
            </div>
          </div>
            </ResizableLayout>
          );
        })()}
      </main>
      <footer className="credit">
        Built on{" "}
        <a href="https://github.com/Fosowl/agenticSeek" target="_blank" rel="noopener noreferrer">
          AgenticSeek
        </a>
      </footer>
    </div>
  );
}

export default App;
