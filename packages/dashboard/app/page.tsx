import { APP_NAME } from "common";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center bg-background text-foreground">
      <h1 className="text-2xl font-semibold">{APP_NAME} dashboard</h1>
    </main>
  );
}
