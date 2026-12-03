// [Integration · Leaderboard · 2026-11-27]: página RSC con el ranking del backend (simulado) → filas en orden; estudiante → 404
// [Patrón]: RSC Test (se resuelve la función async y se renderiza su JSX) | [Principio]: Determinista + Least Privilege
import { render, screen } from "@testing-library/react";
import LeaderboardPage from "@/app/(portal)/leaderboard/page";
import { getLeaderboard } from "@/lib/quiz-api";
import { getCurrentUserRole } from "@/lib/auth";

jest.mock("@/lib/quiz-api", () => ({ getLeaderboard: jest.fn() }));
jest.mock("@/lib/auth", () => ({ getCurrentUserRole: jest.fn() }));
jest.mock("@/app/(portal)/profile/edit/AvatarCard", () => ({ HumanoidAvatar: () => null })); // El avatar no es parte de esta prueba
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND"); // Igual que Next.js: corta el render
  },
}));

const entry = (rank: number, displayName: string, totalPoints: number) => ({ rank, userId: `u${rank}`, displayName, totalPoints, quizzesCompleted: 3, avgAccuracy: 80 });

describe("Integration · LeaderboardPage", () => {
  it("docente → tabla con el ranking en orden", async () => {
    (getCurrentUserRole as jest.Mock).mockResolvedValue("TEACHER");
    (getLeaderboard as jest.Mock).mockResolvedValue({ entries: [entry(1, "Ada", 300), entry(2, "Alan", 200)] });
    render(await LeaderboardPage());
    const rows = screen.getAllByRole("row").slice(1); // Sin la cabecera
    expect(rows[0]).toHaveTextContent("Ada");
    expect(rows[1]).toHaveTextContent("Alan");
  });

  it("estudiante → 404", async () => {
    (getCurrentUserRole as jest.Mock).mockResolvedValue("USER");
    await expect(LeaderboardPage()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
