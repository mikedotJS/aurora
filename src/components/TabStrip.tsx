// Tab strip with drag-to-merge (drop one tab on another to combine their panes
// into a split group), split badges, and new-tab / split buttons.

import { useRef, useState, useEffect } from "react";
import { useStore, activeWorkspace, type Group } from "../state/store";
import { shortenCwd } from "../lib/sys";
import { tabRunning, tabRunningLabel } from "../lib/running";

function tabTitle(g: Group, home: string): string {
  const named = g.name?.trim();
  if (named) return named; // auto-set from the running command (auto-rename-tabs)
  const pane = g.panes[g.active] ?? g.panes[0];
  const short = shortenCwd(pane?.cwd ?? "", home);
  const seg = short.split("/").filter(Boolean).pop();
  return seg && seg !== "~" ? seg : "zsh";
}

// Hoisted so the `?? []` fallback below is a stable reference across renders
// — matching WorkspaceRail.tsx's EMPTY_SCRIPTS convention. A literal `[]`
// inline in a Zustand selector is the exact shape of the historical
// black-screen infinite-render bug (STA-4 QA finding: currently unreachable
// since activeWs always points at an existing workspace, but free to close
// defensively).
const EMPTY_TABS: Group[] = [];

export function TabStrip() {
  const tabs = useStore((s) => activeWorkspace(s)?.tabs ?? EMPTY_TABS);
  const active = useStore((s) => activeWorkspace(s)?.active ?? 0);
  const home = useStore((s) => s.home);
  // Runtime-only maps (never persisted) feeding the sticky-running-server-tabs
  // badge — read as-is (no fresh array/object built in the selector itself, so
  // this can't repeat the Zustand black-screen selector crash).
  const serverStatus = useStore((s) => s.serverStatus);
  const foregroundState = useStore((s) => s.foregroundState);
  const selectTab = useStore((s) => s.selectTab);
  const closeTab = useStore((s) => s.closeTab);
  const newTab = useStore((s) => s.newTab);
  const splitPane = useStore((s) => s.splitPane);
  const mergeTabs = useStore((s) => s.mergeTabs);

  const dragIdx = useRef<number | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);

  // Refs for each tab element — used to scroll the active tab into view when
  // selection changes (keyboard, ⌘-number, or click on an off-screen tab).
  const tabRefs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    tabRefs.current[active]?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [active]);

  return (
    <div
      style={{
        flex: "0 0 39px",
        display: "flex",
        alignItems: "stretch",
        background: "var(--page)",
        borderBottom: "1px solid var(--line)",
        gap: 3,
        fontFamily: "var(--sans)",
      }}
    >
      {/* Horizontally scrollable tab list — tabs are flex:0 0 auto so they keep
          their size and the region scrolls rather than squashing. */}
      <div
        className="ascroll-x"
        style={{
          flex: "1 1 auto",
          minWidth: 0,
          overflowX: "auto",
          overflowY: "hidden",
          display: "flex",
          alignItems: "stretch",
          gap: 3,
          paddingTop: 6,
          paddingLeft: 8,
        }}
      >
      {tabs.map((tab, i) => {
        const isActive = i === active;
        const isDrop = dropTarget === i;
        const running = tabRunning(tab, serverStatus, foregroundState);
        return (
          <div
            key={tab.id}
            ref={(el) => { tabRefs.current[i] = el; }}
            onClick={() => selectTab(i)}
            draggable
            onDragStart={(e) => {
              dragIdx.current = i;
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (dragIdx.current !== null && dragIdx.current !== i) setDropTarget(i);
            }}
            onDragLeave={() => setDropTarget((t) => (t === i ? null : t))}
            onDrop={(e) => {
              e.preventDefault();
              const src = dragIdx.current;
              dragIdx.current = null;
              setDropTarget(null);
              if (src !== null && src !== i) mergeTabs(src, i);
            }}
            onDragEnd={() => {
              dragIdx.current = null;
              setDropTarget(null);
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              height: 33,
              padding: "0 11px 0 13px",
              background: isActive ? "var(--win)" : "transparent",
              border: `1px solid ${isActive ? "var(--line)" : "transparent"}`,
              borderBottom: isActive ? "none" : "1px solid transparent",
              borderRadius: "8px 8px 0 0",
              cursor: isActive ? "default" : "pointer",
              color: isActive ? "var(--fg)" : "var(--dim)",
              position: "relative",
              flex: "0 0 auto",
            }}
          >
            {isActive && (
              <span
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  background: "var(--ac)",
                  boxShadow: "0 0 8px var(--ac)",
                  borderRadius: 2,
                }}
              />
            )}
            {isDrop && (
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  border: "1px solid var(--ac)",
                  borderRadius: "8px 8px 0 0",
                  background: "color-mix(in oklab, var(--ac) 16%, transparent)",
                  boxShadow: "0 0 12px -3px var(--ac)",
                  pointerEvents: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  color: "var(--ac)",
                }}
              >
                ⊟ split
              </span>
            )}
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: isActive ? "var(--ac)" : "var(--faint)",
                boxShadow: isActive ? "0 0 6px var(--ac)" : "none",
                flex: "0 0 auto",
              }}
            />
            <span
              style={{
                fontSize: 12,
                maxWidth: 140,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {tabTitle(tab, home)}
            </span>
            {running && (
              <span
                title={`process running — ${tabRunningLabel(tab, serverStatus, foregroundState)}`}
                style={{
                  flex: "0 0 auto",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 9,
                  color: "var(--warn)",
                  // Faint warn-tinted fill so the live state reads as a *filled*
                  // chip — deliberately distinct from the unfilled, structural
                  // split-count badge below it.
                  background: "color-mix(in oklab, var(--warn) 12%, transparent)",
                  border: "1px solid color-mix(in oklab, var(--warn) 40%, var(--line))",
                  borderRadius: 4,
                  padding: "0 6px 0 5px",
                  height: 14,
                  lineHeight: 1,
                  maxWidth: 110,
                  overflow: "hidden",
                }}
              >
                {/* Breathing dot (real round span so the glow renders) — the one
                    element on the cool slate tab strip that signals "alive now".
                    pulse ends at opacity 1, so reduced-motion leaves it visible. */}
                <span
                  style={{
                    flex: "0 0 auto",
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    background: "var(--warn)",
                    boxShadow: "0 0 5px var(--warn)",
                    animation: "pulse 1.8s ease-in-out infinite",
                  }}
                />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {tabRunningLabel(tab, serverStatus, foregroundState)}
                </span>
              </span>
            )}
            {tab.panes.length > 1 && (
              <span
                title={`${tab.panes.length} panes`}
                style={{
                  flex: "0 0 auto",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 2,
                  fontSize: 9,
                  color: "var(--acd)",
                  border: "1px solid color-mix(in oklab, var(--ac) 35%, var(--line))",
                  borderRadius: 4,
                  padding: "0 4px",
                  height: 14,
                  lineHeight: 1,
                }}
              >
                ⊟{tab.panes.length}
              </span>
            )}
            <span
              onClick={(e) => {
                e.stopPropagation();
                closeTab(i);
              }}
              style={{
                fontSize: 15,
                lineHeight: 1,
                color: "var(--faint)",
                width: 17,
                height: 17,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 5,
                cursor: "pointer",
                opacity: isActive ? 1 : 0.55,
              }}
            >
              ×
            </span>
          </div>
        );
      })}
      </div>

      {/* Pinned action buttons — always reachable, outside the scroll region. */}
      <div
        style={{
          flex: "0 0 auto",
          display: "flex",
          alignItems: "stretch",
          gap: 3,
          paddingTop: 6,
          paddingRight: 8,
        }}
      >
        <div
          onClick={newTab}
          title="new tab (⌘T)"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 30,
            height: 33,
            color: "var(--dim)",
            fontSize: 18,
            lineHeight: 1,
            cursor: "pointer",
            borderRadius: "8px 8px 0 0",
          }}
        >
          +
        </div>
        <div
          onClick={() => splitPane("h")}
          title="split pane (⌘D)"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 30,
            height: 33,
            color: "var(--dim)",
            fontSize: 13,
            lineHeight: 1,
            cursor: "pointer",
            borderRadius: "8px 8px 0 0",
          }}
        >
          ⊟
        </div>
      </div>
    </div>
  );
}
