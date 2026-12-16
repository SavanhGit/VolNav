"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  ArrowUpRight,
  Bookmark,
  Navigation,
  Menu,
  X,
  ChevronRight,
  ArrowDown,
  Footprints,
  Sun,
  Moon,
  Monitor,
  MapPin,
  LayoutGrid,
  Layers,
  LocateFixed,
  Check,
  Clock3,
  Download,
  ChevronUp,
} from "lucide-react";
import Legend from "./legend";
import CampusPanel from "./panel";
import { all, search, suggest } from "../src/directory.mjs";
import {
  icons,
  stairNote,
  type Entrance,
  type Place,
  type Walk,
} from "./places";
const CampusMap = dynamic(() => import("./map"), { ssr: false });
const places = all as Place[];
const batchSize = 30;
type Hit = { b: Place; room: string };
function entranceName(door: Entrance, leaving = false) {
  return [door.label, door.side, stairNote(door, leaving)]
    .filter(Boolean)
    .join(" · ");
}
function highlight(text: string, query: string) {
  const q = query.trim().toLowerCase();
  const at = text.toLowerCase().indexOf(q);
  return !q || at < 0 ? (
    text
  ) : (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}

const keyOf = ({ b, room }: Hit) => b.id + "|" + room;
function unpack(keys: string[]) {
  return keys.flatMap((key) => {
    const [id, room] = key.split("|");
    const b = places.find((p) => p.id === id);
    return b && (!room || b.rooms[room]) ? [{ b, room }] : [];
  });
}
type Panel =
  "legend" | "search" | "saved" | "settings" | "info" | "start" | "route" | "";
function useStored<T>(key: string, initial: T) {
  const [state, setState] = useState(initial);
  useEffect(() => {
    try {
      const v = localStorage.getItem(key);
      if (v) setState(JSON.parse(v));
    } catch {}
  }, [key]);
  function save(next: T) {
    setState(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  return [state, save] as const;
}
export default function Home() {
  const [panel, setPanel] = useState<Panel>("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(batchSize);
  const [categories, setCategories] = useState<string[]>([]);
  const [selection, setSelection] = useState<Hit>();
  const [position, setPosition] = useState<[number, number]>();
  const [walk, setWalk] = useState<Walk>();
  const [entrance, setEntrance] = useState("");
  const [origin, setOrigin] = useState<Place>();
  const [departure, setDeparture] = useState("");
  const [notice, note] = useState("");
  const [system, setSystem] = useState(false);
  const [theme, saveTheme] = useStored("theme", "System");
  const [saved, save] = useStored<string[]>("saved", []);
  const [recent, remember] = useStored<string[]>("recent", []);
  const [offline, setOffline] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const worker = useRef<Worker | null>(null);
  const b = selection?.b;
  const selectedDoor = b?.entrances?.find((door) => door.label === entrance);
  const stairs = b?.entrances?.filter((door) => door.stairs);
  const departureDoors = origin?.entrances?.filter((door) =>
    origin.entries.includes(door.node),
  );
  const originName = origin?.name ?? "My location";
  const room = selection?.room;
  const panelKey = [panel, b?.id, room].join("|");
  const bookmarked = !!selection && saved.includes(keyOf(selection));
  const dark = theme === "Dark" || (theme === "System" && system);
  const start = panel === "start";
  const close = () => {
    request.current++;
    setLimit(batchSize);
    setPanel("");
    setWalk(undefined);
    setSelection(undefined);
    setEntrance("");
    setQuery("");
    note("");
    input.current?.blur();
  };
  useEffect(() => {
    const viewport = window.visualViewport;
    const syncHeight = () => {
      document.documentElement.style.setProperty(
        "--visible-height",
        `${viewport?.height ?? innerHeight}px`,
      );
    };
    syncHeight();
    viewport?.addEventListener("resize", syncHeight);
    const media = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystem(media.matches);
    sync();
    media.addEventListener("change", sync);
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") close();
      if (e.key === "/" && document.activeElement !== input.current) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", key);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then(() => setOffline("Available offline"))
        .catch(() => setOffline("Offline setup unavailable"));
    }
    return () => {
      viewport?.removeEventListener("resize", syncHeight);
      media.removeEventListener("change", sync);
      window.removeEventListener("keydown", key);
      worker.current?.terminate();
      worker.current = null;
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => note(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);
  function show(next: Panel) {
    close();
    setPanel(next);
  }
  function choose(p?: Place, r = "") {
    close();
    if (!p) return;
    const hit = { b: p, room: r },
      key = keyOf(hit);
    remember([key, ...recent.filter((s) => s !== key)].slice(0, 5));
    setSelection(hit);
    setPanel("info");
  }
  function directions(
    from?: Place,
    gps?: [number, number],
    departureDoor?: Entrance & { node: number },
  ) {
    if (!b) return;
    note("");
    const id = ++request.current;
    input.current?.blur();
    setQuery("");
    setPanel("route");
    setOrigin(from);
    setDeparture(departureDoor?.label ?? "");
    setWalk(undefined);
    const w = (worker.current ??= new Worker(
      new URL("../src/walk.worker.mjs", import.meta.url),
      { type: "module" },
    ));
    function fail() {
      if (request.current === id) {
        setPanel("start");
        note("No connected walking route found. Choose a different start.");
      }
    }
    w.onerror = fail;
    w.onmessage = (e) => {
      if (e.data.id !== request.current) return;
      if (!e.data.result) return fail();
      setWalk(e.data.result);
    };
    w.postMessage({
      id,
      start: departureDoor ? [departureDoor.node] : (from?.entries ?? []),
      end: selectedDoor ? [selectedDoor.node] : b.entries,
      position: gps,
    });
  }
  function locate(route = false) {
    if (!navigator.geolocation)
      return note("Location is unavailable on this device.");
    const id = ++request.current;
    note("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        if (id !== request.current) return;
        if (
          c.longitude < -83.968 ||
          c.longitude > -83.91 ||
          c.latitude < 35.931 ||
          c.latitude > 35.971
        )
          return note("Outside the campus map. Choose a building to start.");
        const pos: [number, number] = [c.longitude, c.latitude];
        note("");
        setPosition(pos);
        if (route) directions(undefined, pos);
        else close();
      },
      () => {
        if (id === request.current)
          note(
            "Location unavailable. You can still choose a starting building.",
          );
      },
      { timeout: 9000, enableHighAccuracy: true },
    );
  }
  const searching = panel === "search" || start;
  const allowed = ({ b: p }: Hit) =>
    !start || (p.entries.length > 0 && p.id !== b?.id);
  const results = searching
    ? (search(query, start ? "All" : categories) as Hit[]).filter(allowed)
    : [];
  const suggestions =
    searching && !results.length
      ? (suggest(query, start ? "All" : categories) as Hit[]).filter(allowed)
      : [];
  function focusResult(offset: number, current?: HTMLElement) {
    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>(".panel .row"),
    );
    const index = current
      ? buttons.indexOf(current as HTMLButtonElement) + offset
      : offset > 0
        ? 0
        : buttons.length - 1;
    if (buttons[index]) buttons[index].focus();
    else input.current?.focus();
  }
  function rows(items: Hit[]) {
    return items.map(({ b: p, room: r }) => {
      const Icon = icons[p.category];
      return (
        <button
          className="row"
          onKeyDown={(e) => {
            if (searching && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
              e.preventDefault();
              focusResult(e.key === "ArrowDown" ? 1 : -1, e.currentTarget);
            }
          }}
          key={keyOf({ b: p, room: r })}
          onClick={() => (start ? directions(p) : choose(p, r))}
        >
          <span className="symbol">
            <Icon size={19} />
          </span>
          <span className="grow">
            {highlight(p.name, query)}
            {r && <b className="result-room"> {r}</b>}
            <small>
              {p.codes.length > 0 && (
                <b>{highlight(p.codes.join(" / "), query)}</b>
              )}
              <span className={p.entries.length ? "walk-status" : ""}>
                {p.entries.length ? (
                  <>
                    <Footprints size={13} /> Walking preview
                  </>
                ) : p.xy ? (
                  "Map only"
                ) : (
                  "Directory only"
                )}
              </span>
              {p.address && <span className="result-address">{p.address}</span>}
            </small>
          </span>
          <ChevronRight size={16} />
        </button>
      );
    });
  }
  const back = () => {
    request.current++;
    setWalk(undefined);
    setPanel("info");
    setQuery("");
    input.current?.blur();
  };
  return (
    <main className={dark ? "night" : ""}>
      <CampusMap
        {...{ dark, categories, walk, position, panelKey }}
        selected={b}
        entrance={entrance}
        chooseEntrance={panel === "info" ? setEntrance : undefined}
        choose={(p) => choose(p)}
        locate={() => locate()}
      />
      <header>
        <div className="bar surface">
          <button className="logo" onClick={close} aria-label="VolNav home">
            <svg viewBox="0 0 34 34" width="34" height="34" fill="none">
              <path
                d="M3 5.5 15 30q2 3 4 0L32 4Q33 1 30 2L17 7 5 2Q1 1 3 5.5Z"
                fill="#ff8200"
              />
              <path d="m11 10 6 13 7-14-7 4z" fill="white" />
            </svg>
            VolNav
          </button>
          <Search size={19} className="searchIcon" />
          <input
            aria-label="Search campus"
            placeholder={start ? "Choose a start" : "Building, code or room"}
            ref={input}
            value={query}
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            onFocus={() => {
              if (!start && panel !== "search") {
                setPanel("search");
                setSelection(undefined);
                setWalk(undefined);
                request.current++;
              }
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(batchSize);
              document
                .querySelector(".search.panel, .start.panel")
                ?.scrollTo(0, 0);
              if (!start) setPanel("search");
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                focusResult(e.key === "ArrowDown" ? 1 : -1);
              }
              if (
                e.key === "Enter" &&
                !e.nativeEvent.isComposing &&
                results.length === 1
              ) {
                const hit = results[0];
                if (start) directions(hit.b);
                else choose(hit.b, hit.room);
              }
            }}
          />
          {panel === "search" || start ? (
            <button title="Close search" onClick={start ? back : close}>
              <X size={19} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <div className="right">
          <button
            className="surface saved"
            title="Saved places"
            onClick={() => show(panel === "saved" ? "" : "saved")}
          >
            <Bookmark
              size={19}
              fill={panel === "saved" ? "currentColor" : "none"}
            />
            <span>Saved</span>
          </button>
          <button
            className="surface"
            title="Menu"
            onClick={() => show(panel === "settings" ? "" : "settings")}
          >
            <Menu size={21} />
          </button>
        </div>
      </header>
      {!panel && (
        <div className="map-actions">
          <button className="surface explore" onClick={() => show("search")}>
            <LayoutGrid size={18} />
            Explore<span className="wide-copy">campus</span>
            <ChevronUp size={16} />
          </button>
          <button
            className="surface legend-button"
            aria-label="Legend and filters"
            onClick={() => show("legend")}
          >
            <Layers size={18} />
            Legend
            {!!categories.length && <b>{categories.length}</b>}
          </button>
        </div>
      )}
      {panel && (
        <CampusPanel
          key={panelKey}
          kind={panel}
          back={start || panel === "route" ? back : undefined}
          close={close}
          title={
            {
              search: query ? "Search results" : "Explore campus",
              info: (
                <>
                  {b?.codes.length ? (
                    <span className="building-code">{b.codes.join(" / ")}</span>
                  ) : null}
                  {b?.category}
                </>
              ),
              saved: "Saved places",
              settings: "Map settings",
              legend: "Legend and filters",
              start: "Walk from",
              route: "Walking preview",
            }[panel]
          }
        >
          {panel === "legend" && (
            <Legend
              categories={categories}
              onChange={setCategories}
              onDone={close}
            />
          )}
          {panel === "search" && (
            <div className="chips">
              {["All", ...Object.keys(icons)].map((c) => (
                <button
                  key={c}
                  aria-pressed={
                    c === "All" ? !categories.length : categories.includes(c)
                  }
                  onClick={() => {
                    setLimit(batchSize);
                    setCategories(c === "All" ? [] : [c]);
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          {panel === "search" &&
            !query &&
            !categories.length &&
            recent.length > 0 && (
              <>
                <h3>
                  <Clock3 size={15} /> Recent{" "}
                  <button onClick={() => remember([])}>Clear</button>
                </h3>
                {rows(unpack(recent))}
                <h3>All places</h3>
              </>
            )}
          {start && (
            <>
              <p>
                To {b?.name}
                {selectedDoor && ` · Entrance ${entranceName(selectedDoor)}`}
              </p>
              <button className="action" onClick={() => locate(true)}>
                <LocateFixed size={18} /> Use my location
              </button>
              <h3>Mapped starting entrances</h3>
            </>
          )}
          {(panel === "search" || start) &&
            (results.length ? (
              <>
                {rows(results.slice(0, limit))}
                {results.length > limit && (
                  <button
                    className="show-more"
                    onClick={(e) => {
                      const last = e.currentTarget.previousElementSibling;
                      setLimit(limit + batchSize);
                      requestAnimationFrame(() => {
                        const next = last?.nextElementSibling;
                        if (next instanceof HTMLButtonElement) next.focus();
                      });
                    }}
                  >
                    Show more places ({limit} of {results.length})
                  </button>
                )}
              </>
            ) : suggestions.length ? (
              <>
                <h3 role="status">Did you mean?</h3>
                {rows(suggestions)}
              </>
            ) : (
              <p role="status">
                {start
                  ? "No matching starting entrance. Try another building or use your location."
                  : categories.length
                    ? "No matches in these categories. Choose All to search the whole campus."
                    : "No matches. Try a building name or a different room number."}
              </p>
            ))}
          {panel === "saved" &&
            (saved.length ? (
              rows(unpack(saved))
            ) : (
              <p>
                Choose a building or classroom and tap the bookmark to save it
                here on this device.
              </p>
            ))}
          {panel === "settings" && (
            <>
              <h3>Appearance</h3>
              <div className="themes">
                {[Sun, Moon, Monitor].map((Icon, i) => {
                  const title = ["Light", "Dark", "System"][i];
                  return (
                    <button
                      key={title}
                      aria-pressed={theme === title}
                      onClick={() => saveTheme(title)}
                    >
                      <Icon size={17} />
                      {title}
                    </button>
                  );
                })}
              </div>
              <h3>Campus data</h3>
              <p>
                {places.filter((p) => p.xy).length} mapped places ·{" "}
                {places.reduce((n, p) => n + Object.keys(p.rooms).length, 0)}{" "}
                room listings. Walking previews connect{" "}
                {places.filter((p) => p.entries.length).length} buildings.
              </p>
              {offline && (
                <p className="flex items-center gap-2">
                  <Download size={17} />
                  {offline}
                </p>
              )}
              <p>
                Building heights are approximate. Location stays on this device.
                VolNav is independent of UT Knoxville. Map data © OpenStreetMap
                contributors.
              </p>
              <button
                className="link"
                onClick={() => {
                  remember([]);
                  save([]);
                  setPosition(undefined);
                  note("Saved places and recent searches cleared.");
                }}
              >
                Clear saved places and history
              </button>
            </>
          )}
          {panel === "info" && selection && b && (
            <>
              <div className="title">
                <h1>{b.name}</h1>
                <button
                  aria-pressed={bookmarked}
                  title={bookmarked ? "Remove bookmark" : "Save place"}
                  onClick={() =>
                    save(
                      bookmarked
                        ? saved.filter((s) => s !== keyOf(selection))
                        : [keyOf(selection), ...saved],
                    )
                  }
                >
                  <Bookmark
                    fill={bookmarked ? "currentColor" : "none"}
                    size={22}
                  />
                </button>
              </div>
              {room && <strong className="selected-room">Room {room}</strong>}
              {b.address && (
                <p className="flex items-center gap-1">
                  <MapPin size={16} />
                  {b.address}
                </p>
              )}
              {b.entrances && (
                <div className="entrance">
                  <div>
                    <label htmlFor="arrival">Entrance</label>
                    {!!stairs?.length && (
                      <span>
                        {stairs
                          .map((door) => `${stairNote(door)} at ${door.label}`)
                          .join(", ")}
                      </span>
                    )}
                  </div>
                  <select
                    id="arrival"
                    value={entrance}
                    onChange={(event) => setEntrance(event.target.value)}
                  >
                    <option value="">Shortest walk</option>
                    {b.entrances.map((door) => (
                      <option key={door.label} value={door.label}>
                        {entranceName(door)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {b.entries.length ? (
                <button className="action" onClick={() => setPanel("start")}>
                  <Navigation size={18} /> Walking directions
                </button>
              ) : (
                <p>
                  {b.xy
                    ? "Walking directions unavailable for this building."
                    : "Directory only. No confirmed location on this campus map."}
                </p>
              )}
              <a
                className="link"
                href={room ? b.rooms[room] : b.source}
                target="_blank"
                rel="noreferrer"
              >
                {room
                  ? "UT classroom details"
                  : b.source.includes("utk.edu")
                    ? "UT building directory"
                    : b.source.includes("arcgis.com")
                      ? "UT building inventory"
                      : "View on OpenStreetMap"}{" "}
                <ArrowUpRight size={16} />
              </a>
              {Object.keys(b.rooms).length > 0 && (
                <>
                  <h3>Classrooms</h3>
                  <div className="rooms">
                    {Object.keys(b.rooms)
                      .sort((a, b) =>
                        a.localeCompare(b, "en", { numeric: true }),
                      )
                      .map((r) => (
                        <button
                          key={r}
                          aria-pressed={room === r}
                          onClick={() => choose(b, r)}
                        >
                          {r}
                        </button>
                      ))}
                  </div>
                </>
              )}
            </>
          )}
          {panel === "route" && (
            <>
              {walk ? (
                <>
                  <strong className="flex gap-2 items-center">
                    <Footprints />
                    {walk.meters === 0
                      ? "At entrance"
                      : `${Math.max(1, Math.round(walk.meters / 78))} min`}{" "}
                    · {Math.round(walk.meters * 3.281)} ft
                  </strong>
                  <p className="trip">
                    {originName} → {b?.name}
                  </p>
                  {walk.startEntrance && (
                    <div className="door-note">
                      Start at entrance {entranceName(walk.startEntrance, true)}
                    </div>
                  )}
                  {walk.endEntrance && (
                    <div className="door-note">
                      Arrive at entrance {entranceName(walk.endEntrance)}
                    </div>
                  )}
                  <p className="route-warning">
                    May include stairs. Follow posted signs.
                  </p>
                </>
              ) : (
                <p role="status">Finding a walk…</p>
              )}
              {departureDoors && departureDoors.length > 1 && (
                <div className="entrance departure">
                  <div>
                    <label htmlFor="departure">Departure entrance</label>
                  </div>
                  <select
                    id="departure"
                    value={departure}
                    onChange={(event) => {
                      const label = event.target.value;
                      directions(
                        origin,
                        undefined,
                        departureDoors.find((door) => door.label === label),
                      );
                    }}
                  >
                    <option value="">Shortest walk</option>
                    {departureDoors.map((door) => (
                      <option key={door.label} value={door.label}>
                        {entranceName(door, true)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {walk && (
                <>
                  <div className="journey">
                    <div>
                      <span>From</span>
                      {originName}
                    </div>
                    <ArrowDown size={18} aria-hidden="true" />
                    <div>
                      <span>To</span>
                      {b?.name}
                      {b?.address && <small>{b.address}</small>}
                    </div>
                  </div>
                  <p className="guidance">
                    Directions end at the building entrance. Paths and entrances
                    have not been field-verified.
                  </p>
                  <button
                    className="link change-start"
                    onClick={() => {
                      request.current++;
                      setWalk(undefined);
                      setPanel("start");
                    }}
                  >
                    Change starting point
                  </button>
                  <button className="action" onClick={back}>
                    <Check size={18} /> End route
                  </button>
                </>
              )}
            </>
          )}
        </CampusPanel>
      )}
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
      <a
        className="credit"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap contributors
      </a>
    </main>
  );
}
