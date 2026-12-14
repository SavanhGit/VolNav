import "@fontsource-variable/inter/index.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "./style.css";
export const metadata = {
  title: "VolNav · UT Knoxville campus map",
  description:
    "Find buildings and classrooms at the University of Tennessee, Knoxville.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
