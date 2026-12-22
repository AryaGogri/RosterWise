import "./style.css";
export const metadata = {
  title: "RosterWise | Operations workspace",
  description: "Workforce scheduling and coverage planning",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
