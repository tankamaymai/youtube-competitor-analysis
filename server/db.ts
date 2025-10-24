import { eq, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, youtubeChannels, youtubeVideos, analysisResults, InsertYoutubeChannel, InsertYoutubeVideo, InsertAnalysisResult } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/**
 * YouTubeチャンネルを保存または更新
 */
export async function upsertYoutubeChannel(channel: InsertYoutubeChannel): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert channel: database not available");
    return;
  }

  try {
    await db.insert(youtubeChannels).values(channel).onDuplicateKeyUpdate({
      set: {
        channelName: channel.channelName,
        subscriberCount: channel.subscriberCount,
        videoCount: channel.videoCount,
        description: channel.description,
        thumbnailUrl: channel.thumbnailUrl,
        updatedAt: new Date(),
      },
    });
  } catch (error) {
    console.error("[Database] Failed to upsert channel:", error);
    throw error;
  }
}

/**
 * YouTube動画を保存または更新
 */
export async function upsertYoutubeVideo(video: InsertYoutubeVideo): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert video: database not available");
    return;
  }

  try {
    await db.insert(youtubeVideos).values(video).onDuplicateKeyUpdate({
      set: {
        title: video.title,
        description: video.description,
        viewCount: video.viewCount,
        likeCount: video.likeCount,
        commentCount: video.commentCount,
        performanceScore: video.performanceScore,
        updatedAt: new Date(),
      },
    });
  } catch (error) {
    console.error("[Database] Failed to upsert video:", error);
    throw error;
  }
}

/**
 * チャンネル内の動画を取得
 */
export async function getVideosByChannelId(channelId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get videos: database not available");
    return [];
  }

  try {
    return await db
      .select()
      .from(youtubeVideos)
      .where(eq(youtubeVideos.channelId, channelId))
      .orderBy(desc(youtubeVideos.viewCount));
  } catch (error) {
    console.error("[Database] Failed to get videos:", error);
    throw error;
  }
}

/**
 * 分析結果を保存
 */
export async function saveAnalysisResult(result: InsertAnalysisResult): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot save analysis result: database not available");
    return;
  }

  try {
    await db.insert(analysisResults).values(result);
  } catch (error) {
    console.error("[Database] Failed to save analysis result:", error);
    throw error;
  }
}

/**
 * ユーザーの分析結果を取得
 */
export async function getAnalysisResultsByUserId(userId: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get analysis results: database not available");
    return [];
  }

  try {
    return await db
      .select()
      .from(analysisResults)
      .where(eq(analysisResults.userId, userId))
      .orderBy(desc(analysisResults.createdAt));
  } catch (error) {
    console.error("[Database] Failed to get analysis results:", error);
    throw error;
  }
}
