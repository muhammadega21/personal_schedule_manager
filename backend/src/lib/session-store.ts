import { Cookie, Store, type SessionData } from "express-session";
import { prisma } from "./prisma.js";

export class DatabaseSessionStore extends Store {
  async get(
    sessionId: string,
    callback: (error: unknown, session?: SessionData | null) => void
  ): Promise<void> {
    try {
      const stored = await prisma.session.findUnique({ where: { id: sessionId } });
      if (!stored) {
        callback(null, null);
        return;
      }
      if (stored.expiresAt <= new Date()) {
        await prisma.session.delete({ where: { id: sessionId } });
        callback(null, null);
        return;
      }

      const cookie = new Cookie();
      cookie.expires = stored.expiresAt;
      cookie.originalMaxAge = Math.max(0, stored.expiresAt.getTime() - Date.now());
      callback(null, { cookie, userId: stored.userId });
    } catch (error) {
      callback(error);
    }
  }

  async set(
    sessionId: string,
    session: SessionData,
    callback?: (error?: unknown) => void
  ): Promise<void> {
    try {
      if (!session.userId) {
        callback?.();
        return;
      }
      const expiresAt =
        session.cookie.expires instanceof Date
          ? session.cookie.expires
          : new Date(Date.now() + (session.cookie.maxAge ?? 86_400_000));

      await prisma.session.upsert({
        where: { id: sessionId },
        update: { userId: session.userId, expiresAt },
        create: { id: sessionId, userId: session.userId, expiresAt }
      });
      callback?.();
    } catch (error) {
      callback?.(error);
    }
  }

  async destroy(sessionId: string, callback?: (error?: unknown) => void): Promise<void> {
    try {
      await prisma.session.deleteMany({ where: { id: sessionId } });
      callback?.();
    } catch (error) {
      callback?.(error);
    }
  }

  async touch(
    sessionId: string,
    session: SessionData,
    callback?: (error?: unknown) => void
  ): Promise<void> {
    try {
      const expiresAt =
        session.cookie.expires instanceof Date
          ? session.cookie.expires
          : new Date(Date.now() + (session.cookie.maxAge ?? 86_400_000));
      await prisma.session.updateMany({ where: { id: sessionId }, data: { expiresAt } });
      callback?.();
    } catch (error) {
      callback?.(error);
    }
  }
}
