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
  ArrowLeft,
  Footprints,
  Sun,
  Moon,
  Monitor,
  MapPin,
  LayoutGrid,
  LocateFixed,
  Check,
  Clock3,
  Download,
  ChevronUp,
} from "lucide-react";
import { all, search } from "../src/directory.mjs";
import { icons, type Place, type Walk } from "./places";
const CampusMap = dynamic(() => import("./map"), { ssr: false });
const places = all as Place[];
type Hit = { b: Place; room: string };
const keyOf = ({ b, room }: Hit) => b.id + "|" + room;
function unpack(keys: string[]) {
  return keys.flatMap((key) => {
    const [id, room] = key.split("|");
    const b = places.find((p) => p.id === id);
    return b && (!room || b.rooms[room]) ? [{ b, room }] : [];
  });
}
type Panel = "search" | "saved" | "settings" | "info" | "start" | "route" | "";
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
  const [category, setCategory] = useState("All");
  const [selection, setSelection] = useState<Hit>();
  const [position, setPosition] = useState<[number, number]>();
  const [walk, setWalk] = useState<Walk>();
  const [origin, setOrigin] = useState("");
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
  const room = selection?.room;
  const bookmarked = !!selection && saved.includes(keyOf(selection));
  const dark = theme === "Dark" || (theme === "System" && system);
  const start = panel === "start";
  const close = () => {
    request.current++;
    setPanel("");
    setWalk(undefined);
    setSelection(undefined);
    setCategory("All");
    setQuery("");
    note("");
    input.current?.blur();
  };
  useEffect(() => {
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
  function directions(from?: Place, gps?: [number, number]) {
    if (!b) return;
    const id = ++request.current;
    input.current?.blur();
    setQuery("");
    setPanel("route");
    setOrigin(from?.name ?? "My location");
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
      start: from?.entries ?? [],
      end: b.entries,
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
  const results = (search(query, category) as Hit[]).filter(
    ({ b: p }) => !start || (p.entries.length && p.id !== b?.id),
  );
  function rows(items: Hit[]) {
    return items.map(({ b: p, room: r }) => {
      const Icon = icons[p.category];
      return (
        <button
          className="row"
          key={keyOf({ b: p, room: r })}
          onClick={() => (start ? directions(p) : choose(p, r))}
        >
          <span className="symbol">
            <Icon size={19} />
          </span>
          <span className="grow">
            {p.name}
            {r && " · " + r}
            <small>
              {p.codes.length > 0 && <b>{p.codes.join(" / ")} · </b>}
              {p.category}
              {!p.xy ? " · Directory only" : p.address ? " · " + p.address : ""}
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
        {...{ dark, category, walk, position }}
        selected={b}
        choose={(p) => choose(p)}
        locate={() => locate()}
        settings={() => show("settings")}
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
              if (!start) setPanel("search");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results.length === 1) {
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
        <button className="surface explore" onClick={() => show("search")}>
          <LayoutGrid size={18} />
          Explore campus
          <ChevronUp size={16} />
        </button>
      )}
      {panel && (
        <section
          key={panel}
          className={"surface panel " + panel}
          aria-label="Campus details"
        >
          <div className="handle" />
          <div className="heading">
            {start || panel === "route" ? (
              <button title="Back" onClick={back}>
                <ArrowLeft size={20} />
              </button>
            ) : null}
            <h2>
              {
                (
                  {
                    search: query ? "Search results" : "Explore campus",
                    info: [b?.category, ...(b?.codes ?? [])].join(" · "),
                    saved: "Saved places",
                    settings: "Map settings",
                    start: "Walk from",
                    route: "Walking route",
                  } as const
                )[panel]
              }
            </h2>
            <button className="dismiss" title="Close" onClick={close}>
              <X size={18} />
            </button>
          </div>
          {panel === "search" && (
            <div className="chips">
              {["All", ...Object.keys(icons)].map((c) => (
                <button
                  key={c}
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
          {panel === "search" &&
            !query &&
            category === "All" &&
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
              <p>To {b?.name}</p>
              <button className="action" onClick={() => locate(true)}>
                <LocateFixed size={18} /> Use my location
              </button>
              <h3>Mapped starting entrances</h3>
            </>
          )}
          {(panel === "search" || start) &&
            (results.length ? (
              rows(results)
            ) : (
              <p>No matches. Try a building name or a different room number.</p>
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
                Location stays on this device. VolNav is independent of UT
                Knoxville. Map data © OpenStreetMap contributors.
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
              {room && <strong>Room {room}</strong>}
              {b.address && (
                <p className="flex items-center gap-1">
                  <MapPin size={16} />
                  {b.address}
                </p>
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
                    {Math.max(1, Math.round(walk.meters / 78))} min ·{" "}
                    {Math.round(walk.meters * 3.281)} ft
                  </strong>
                  <p>
                    {origin} → {b?.name}
                  </p>
                  <p>
                    Preview from mapped paths. Entrances are unverified and
                    routes may include stairs. Follow posted signs.
                  </p>
                  <button className="action" onClick={back}>
                    <Check size={18} /> End route
                  </button>
                </>
              ) : (
                <p>Finding a walk…</p>
              )}
            </>
          )}
        </section>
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
