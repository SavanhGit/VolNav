import { Check, MapPinned } from "lucide-react";
import { all } from "../src/directory.mjs";
import { icons, palette } from "./places";
import styles from "./legend.module.css";

const mapped = all.filter((place) => place.xy);
const options = Object.entries({ All: MapPinned, ...icons }).map(
  ([name, Icon]) => ({
    name,
    Icon,
    count:
      name === "All"
        ? mapped.length
        : mapped.filter((place) => place.category === name).length,
  }),
);

type Props = {
  categories: string[];
  onChange: (categories: string[]) => void;
  onDone: () => void;
};

export default function Legend({ categories, onChange, onDone }: Props) {
  const active = categories.length ? categories : ["All"];
  const total = options.reduce(
    (sum, option) => sum + (active.includes(option.name) ? option.count : 0),
    0,
  );

  function toggle(name: string) {
    if (name === "All") return onChange([]);
    const next = categories.includes(name)
      ? categories.filter((category) => category !== name)
      : [...categories, name];
    onChange(next.length === options.length - 1 ? [] : next);
  }

  return (
    <>
      <p className={styles.hint}>Choose one or more categories.</p>
      <div
        className={styles.filters}
        role="group"
        aria-label="Place categories"
      >
        {options.map(({ name, Icon, count }) => {
          const pressed = active.includes(name);
          return (
            <button
              key={name}
              type="button"
              aria-pressed={pressed}
              aria-description={`${count} mapped places`}
              onClick={() => toggle(name)}
            >
              <span
                aria-hidden="true"
                className={styles.pin}
                style={{ backgroundColor: palette[name] ?? "#253c40" }}
              >
                <Icon size={16} strokeWidth={2.25} />
                {pressed && <Check size={15} strokeWidth={3.5} />}
              </span>
              {name}
              <span className={styles.count} aria-hidden="true">
                {count}
              </span>
            </button>
          );
        })}
      </div>
      <ul aria-label="Map symbols" className={styles.key}>
        <li>
          <span aria-hidden="true" className={styles.selected} />
          Selected place
        </li>
        <li>
          <span aria-hidden="true" className={styles.position} />
          Your location
        </li>
        <li>
          <span aria-hidden="true" className={styles.door}>
            A
          </span>
          Entrance
        </li>
        <li>
          <span aria-hidden="true" className={styles.end} />
          Start or end
        </li>
        <li>
          <span aria-hidden="true" className={styles.path} />
          Footpath
        </li>
        <li>
          <span aria-hidden="true" className={styles.stairs} />
          Stairs
        </li>
        <li>
          <span aria-hidden="true" className={styles.crossing} />
          Crossing
        </li>
        <li>
          <span aria-hidden="true" className={styles.bridge} />
          Footbridge
        </li>
        <li>
          <span aria-hidden="true" className={styles.tree} />
          Tree
        </li>
        <li>
          <span aria-hidden="true" className={styles.route} />
          Walking preview
        </li>
      </ul>
      <div className={styles.footer}>
        <span role="status">
          {total} mapped {total === 1 ? "place" : "places"}
        </span>
        <button type="button" className="action" onClick={onDone}>
          Done
        </button>
      </div>
    </>
  );
}
