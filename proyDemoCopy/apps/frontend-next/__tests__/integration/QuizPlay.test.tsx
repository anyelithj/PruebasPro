// [Integration · presentar un quiz · 2026-11-27]: Redux + useQuiz + fetch → inicia sesión, responde, muestra «Correcto» y al terminar va a resultados
// [Patrón]: Integration Test (jsdom, fetch simulado por URL) | [Principio]: Determinista
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { makeStore } from "@/store";
import { QuizPlayClient } from "@/app/(portal)/quiz/[id]/play/QuizPlayClient";
import type { Quiz, QuizSession } from "@/types/quiz";

const pushMock = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock, refresh: jest.fn(), back: jest.fn() }) }));

const quiz: Quiz = {
  id: "qz1", title: "Present simple", category: "grammar", difficulty: "easy", language: "en", authorId: "t1", source: "manual",
  timePerQuestionSeconds: 60, isPublished: true, createdAt: "2026-11-27T00:00:00Z", kind: "practice",
  questions: [{ id: "q1", text: "She ___ to school.", type: "multiple_choice", options: ["go", "goes"], difficulty: "easy", position: 0 }],
};
const session = (answers: QuizSession["answers"], status: QuizSession["status"] = "in_progress"): QuizSession => ({
  id: "s1", userId: "u1", quizId: "qz1", status, answers, totalScore: answers.length * 10, correctCount: answers.length, startedAt: "2026-11-27T00:00:00Z",
});
const answered = [{ questionId: "q1", userAnswer: "goes", isCorrect: true, score: 10, timeTakenMs: 900, answeredAt: "2026-11-27T00:00:01Z" }];
const json = (body: unknown) => ({ ok: true, json: async () => body });

describe("Integration · QuizPlayClient", () => {
  beforeEach(() => {
    pushMock.mockClear();
    // `jest.fn` por URL: inicio de sesión · respuesta · fin
    global.fetch = jest.fn((url: string) =>
      Promise.resolve(
        url.endsWith("/session") ? json(session([]))
        : url.includes("/answer") ? json({ session: session(answered), isCorrect: true, score: 10 })
        : json(session(answered, "completed")),
      ),
    ) as unknown as typeof fetch;
  });
  afterEach(() => jest.restoreAllMocks());

  it("responder → «Correcto» → «Ver resultados» lleva a /quiz/:id/results", async () => {
    render(<Provider store={makeStore()}><QuizPlayClient quiz={quiz} /></Provider>);
    await userEvent.click(await screen.findByText("goes"));
    await userEvent.click(screen.getByRole("button", { name: "Responder" }));
    expect(await screen.findByText(/Correcto · \+10 puntos/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ver resultados" }));
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/quiz/qz1/results"));
    expect(global.fetch).toHaveBeenCalledWith("/api/quiz/session/s1/answer", expect.objectContaining({ method: "POST" }));
  });
});
