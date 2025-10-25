import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { 
  upsertYoutubeChannel, 
  upsertYoutubeVideo, 
  getVideosByChannelId,
  saveAnalysisResult,
  getAnalysisResultsByUserId
} from "./db";

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

/**
 * YouTube APIを使用してチャンネル情報を取得
 */
async function getChannelInfo(channelId: string) {
  const response = await fetch(
    `${YOUTUBE_API_BASE}/channels?part=statistics,snippet&id=${channelId}&key=${YOUTUBE_API_KEY}`
  );
  const data = await response.json();
  return data.items?.[0];
}

/**
 * YouTube APIを使用してチャンネルの動画を検索
 */
async function searchChannelVideos(channelId: string, maxResults: number = 50) {
  const response = await fetch(
    `${YOUTUBE_API_BASE}/search?part=snippet&channelId=${channelId}&type=video&maxResults=${maxResults}&order=date&key=${YOUTUBE_API_KEY}`
  );
  const data = await response.json();
  return data.items || [];
}

/**
 * YouTube APIを使用して動画の詳細情報を取得
 */
async function getVideoStats(videoIds: string[]) {
  if (videoIds.length === 0) return [];
  
  const response = await fetch(
    `${YOUTUBE_API_BASE}/videos?part=statistics,snippet,contentDetails&id=${videoIds.join(",")}&key=${YOUTUBE_API_KEY}`
  );
  const data = await response.json();
  return data.items || [];
}

/**
 * ISO 8601形式の動画長をミリ秒に変換
 */
function parseDuration(duration: string): number {
  const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
  let totalSeconds = 0;

  if (match) {
    if (match[1]) totalSeconds += parseInt(match[1]) * 3600;
    if (match[2]) totalSeconds += parseInt(match[2]) * 60;
    if (match[3]) totalSeconds += parseInt(match[3]);
  }

  return totalSeconds;
}

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  youtube: router({
    /**
     * キーワードで動画を検索
     */
    searchVideos: protectedProcedure
      .input(z.object({
        query: z.string().min(1),
        regionCode: z.string().optional(),
        videoDuration: z.enum(["any", "short", "medium", "long"]).optional(),
        maxResults: z.number().int().min(1).max(100).default(100),
        publishedAfter: z.string().optional(),
        minSubscribers: z.number().int().min(0).optional(),
        maxSubscribers: z.number().int().min(0).optional(),
      }))
      .mutation(async ({ input }) => {
        try {
          console.log("[YouTube Search] Query:", input.query);
          console.log("[YouTube Search] API Key exists:", !!YOUTUBE_API_KEY);
          console.log("[YouTube Search] Requested maxResults:", input.maxResults);
          
          let allVideoIds: string[] = [];
          let nextPageToken: string | undefined = undefined;
          const requestsNeeded = Math.ceil(input.maxResults / 50);
          
          // YouTube APIは1回のリクエストで最大50件まで取得可能
          // 100件を取得するには、複数回のリクエストが必要
          for (let i = 0; i < requestsNeeded; i++) {
            const remainingResults = input.maxResults - allVideoIds.length;
            const currentMaxResults = Math.min(50, remainingResults);
            
            const params = new URLSearchParams({
              part: "snippet",
              q: input.query,
              type: "video",
              maxResults: currentMaxResults.toString(),
              key: YOUTUBE_API_KEY || "",
            });

            if (input.regionCode) {
              params.append("regionCode", input.regionCode);
            }

            if (input.videoDuration && input.videoDuration !== "any") {
              params.append("videoDuration", input.videoDuration);
            }

            if (input.publishedAfter) {
              params.append("publishedAfter", input.publishedAfter);
            }
            
            if (nextPageToken) {
              params.append("pageToken", nextPageToken);
            }

            const searchUrl = `${YOUTUBE_API_BASE}/search?${params.toString()}`;
            console.log(`[YouTube Search] Request ${i + 1}/${requestsNeeded}:`, searchUrl.substring(0, 100) + "...");
            
            const searchResponse = await fetch(searchUrl);
            console.log("[YouTube Search] Response status:", searchResponse.status);
            
            const searchData = await searchResponse.json();
            
            if (!searchResponse.ok) {
              console.error("[YouTube Search] API Error:", searchData);
              throw new Error(searchData.error?.message || "YouTube API error");
            }
            
            const videoIds = searchData.items?.map((item: any) => item.id.videoId) || [];
            allVideoIds = allVideoIds.concat(videoIds);
            console.log(`[YouTube Search] Found ${videoIds.length} videos in request ${i + 1}, total: ${allVideoIds.length}`);
            
            nextPageToken = searchData.nextPageToken;
            
            // 次のページがない、または必要な件数に達した場合は終了
            if (!nextPageToken || allVideoIds.length >= input.maxResults) {
              break;
            }
          }
          
          const videoIds = allVideoIds.slice(0, input.maxResults);
          console.log("[YouTube Search] Final video count:", videoIds.length);

          if (videoIds.length === 0) {
            console.log("[YouTube Search] No videos found");
            return { videos: [], summary: { totalVideos: 0, query: input.query } };
          }

          // 動画の詳細情報（統計情報を含む）を取得
          // YouTube APIは1回のリクエストで最大50件までしか処理できないので、複数回に分ける
          let videoStats: any[] = [];
          for (let i = 0; i < videoIds.length; i += 50) {
            const batch = videoIds.slice(i, i + 50);
            const batchStats = await getVideoStats(batch);
            videoStats = videoStats.concat(batchStats);
            console.log(`[YouTube Search] Fetched stats for ${batchStats.length} videos (batch ${Math.floor(i/50) + 1})`);
          }
          
          if (!videoStats || videoStats.length === 0) {
            console.log("[YouTube Search] No video stats found");
            return { videos: [], summary: { totalVideos: 0, query: input.query } };
          }

          // チャンネルIDを抽出してチャンネル情報を取得
          const uniqueChannelIds = new Set(videoStats.map((v: any) => v.snippet.channelId));
          const channelIds = Array.from(uniqueChannelIds) as string[];
          const channelInfoMap: Record<string, any> = {};
          
          for (const channelId of channelIds) {
            try {
              const channelInfo = await getChannelInfo(channelId);
              if (channelInfo) {
                channelInfoMap[channelId] = {
                  subscriberCount: parseInt(channelInfo.statistics?.subscriberCount || "0"),
                };
              }
            } catch (error) {
              console.log(`[YouTube Search] Failed to get channel info for ${channelId}`);
            }
          }
          
          let videos = videoStats.map((video: any) => {
            const duration = video.contentDetails?.duration || "PT0S";
            const durationSeconds = parseDuration(duration);
            const isShort: boolean = durationSeconds <= 60;
            const channelId = video.snippet.channelId;
            const subscriberCount = channelInfoMap[channelId]?.subscriberCount || 0;

            return {
              videoId: video.id,
              title: video.snippet.title,
              channelTitle: video.snippet.channelTitle,
              channelId: video.snippet.channelId,
              description: video.snippet.description,
              publishedAt: video.snippet.publishedAt,
              viewCount: parseInt(video.statistics?.viewCount || "0"),
              likeCount: parseInt(video.statistics?.likeCount || "0"),
              commentCount: parseInt(video.statistics?.commentCount || "0"),
              thumbnailUrl: video.snippet.thumbnails?.medium?.url || "",
              duration: video.contentDetails?.duration || "PT0S",
              durationSeconds,
              isShort,
              channelSubscribers: subscriberCount,
            };
          });

          // チャンネル登録者数でフィルタリング
          if (input.minSubscribers !== undefined || input.maxSubscribers !== undefined) {
            videos = videos.filter((v: any) => {
              const subscribers = v.channelSubscribers;
              if (input.minSubscribers !== undefined && subscribers < input.minSubscribers) {
                return false;
              }
              if (input.maxSubscribers !== undefined && subscribers > input.maxSubscribers) {
                return false;
              }
              return true;
            });
            console.log(`[YouTube Search] After subscriber filter: ${videos.length} videos`);
          }

          return {
            videos,
            summary: {
              totalVideos: videos.length,
              query: input.query,
              shortVideos: videos.filter((v: any) => v.isShort).length,
              regularVideos: videos.filter((v: any) => !v.isShort).length,
            },
          };
        } catch (error) {
          console.error("Error searching videos:", error);
          throw error;
        }
      }),

    /**
     * チャンネルを検索して分析
     */
    analyzeChannel: protectedProcedure
      .input(z.object({
        channelId: z.string().min(1),
        maxVideos: z.number().int().min(1).max(50).default(50),
      }))
      .mutation(async ({ input, ctx }) => {
        try {
          const channelInfo = await getChannelInfo(input.channelId);
          if (!channelInfo) {
            throw new Error("チャンネルが見つかりません");
          }

          const channelData = {
            channelId: input.channelId,
            channelName: channelInfo.snippet.title,
            subscriberCount: parseInt(channelInfo.statistics.subscriberCount || "0"),
            videoCount: parseInt(channelInfo.statistics.videoCount || "0"),
            description: channelInfo.snippet.description,
            thumbnailUrl: channelInfo.snippet.thumbnails.default?.url,
          };

          await upsertYoutubeChannel(channelData);

          const searchResults = await searchChannelVideos(input.channelId, input.maxVideos);
          const videoIds = searchResults.map((item: any) => item.id.videoId);

          const videoStats = await getVideoStats(videoIds);

          let totalViews = 0;
          let totalLikes = 0;
          let totalComments = 0;
          const videos = [];

          for (const video of videoStats) {
            const viewCount = parseInt(video.statistics.viewCount || "0");
            const likeCount = parseInt(video.statistics.likeCount || "0");
            const commentCount = parseInt(video.statistics.commentCount || "0");
            
            totalViews += viewCount;
            totalLikes += likeCount;
            totalComments += commentCount;

            const performanceScore = channelData.subscriberCount > 0 
              ? (viewCount / channelData.subscriberCount).toFixed(4)
              : "0";

            const videoData = {
              channelId: input.channelId,
              videoId: video.id,
              title: video.snippet.title,
              description: video.snippet.description,
              publishedAt: new Date(video.snippet.publishedAt),
              viewCount,
              likeCount,
              commentCount,
              thumbnailUrl: video.snippet.thumbnails.default?.url,
              performanceScore,
            };

            await upsertYoutubeVideo(videoData);
            videos.push(videoData);
          }

          const averageViews = videos.length > 0 ? Math.floor(totalViews / videos.length) : 0;
          
          await saveAnalysisResult({
            userId: ctx.user.id,
            searchQuery: input.channelId,
            channelId: input.channelId,
            channelName: channelData.channelName,
            subscriberCount: channelData.subscriberCount,
            videoCount: channelData.videoCount,
            totalViews,
            averageViews,
            totalLikes,
            totalComments,
          });

          return {
            channel: channelData,
            videos: videos.sort((a, b) => b.viewCount - a.viewCount),
            summary: {
              totalVideos: videos.length,
              totalViews,
              averageViews,
              totalLikes,
              totalComments,
              subscriberCount: channelData.subscriberCount,
            },
          };
        } catch (error) {
          console.error("Error analyzing channel:", error);
          throw error;
        }
      }),

    /**
     * チャンネルの動画を取得
     */
    getChannelVideos: protectedProcedure
      .input(z.object({
        channelId: z.string().min(1),
      }))
      .query(async ({ input }) => {
        try {
          return await getVideosByChannelId(input.channelId);
        } catch (error) {
          console.error("Error getting channel videos:", error);
          throw error;
        }
      }),

    /**
     * 分析結果の履歴を取得
     */
    getAnalysisHistory: protectedProcedure
      .query(async ({ ctx }) => {
        try {
          return await getAnalysisResultsByUserId(ctx.user.id);
        } catch (error) {
          console.error("Error getting analysis history:", error);
          throw error;
        }
      }),

    /**
     * 動画の長さを判定（ショート動画か通常動画か）
     */
    isShortVideo: publicProcedure
      .input(z.object({
        duration: z.string(),
      }))
      .query(({ input }) => {
        try {
          const totalSeconds = parseDuration(input.duration);
          return totalSeconds <= 60;
        } catch (error) {
          return false;
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
