import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { Download, ArrowLeft, TrendingUp, Filter } from "lucide-react";

interface VideoData {
  videoId: string;
  title: string;
  channelTitle: string;
  channelId: string;
  description: string;
  publishedAt: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  thumbnailUrl: string;
  duration: string;
  durationSeconds: number;
  isShort: boolean;
}

interface SearchResultsData {
  videos: VideoData[];
  summary: {
    totalVideos: number;
    query: string;
    shortVideos?: number;
    regularVideos?: number;
  };
}

export default function SearchResults() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [data, setData] = useState<SearchResultsData | null>(null);
  const [filterType, setFilterType] = useState<"all" | "short" | "regular">("all");
  const [sortBy, setSortBy] = useState<"views" | "likes" | "comments" | "date">("views");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // sessionStorage からデータを取得
    const storedData = sessionStorage.getItem("searchResults");
    if (storedData) {
      try {
        const parsedData = JSON.parse(storedData);
        setData(parsedData);
        // 使用後は削除
        sessionStorage.removeItem("searchResults");
      } catch (error) {
        console.error("Failed to parse search results:", error);
        setLocation("/");
      }
    } else {
      // データがない場合はホームに戻る
      setLocation("/");
    }
    setIsLoading(false);
  }, [setLocation]);

  const filteredVideos = useMemo(() => {
    if (!data) return [];
    
    let filtered = [...data.videos];

    if (filterType === "short") {
      filtered = filtered.filter((v) => v.isShort);
    } else if (filterType === "regular") {
      filtered = filtered.filter((v) => !v.isShort);
    }

    filtered.sort((a, b) => {
      switch (sortBy) {
        case "views":
          return b.viewCount - a.viewCount;
        case "likes":
          return b.likeCount - a.likeCount;
        case "comments":
          return b.commentCount - a.commentCount;
        case "date":
          return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
        default:
          return 0;
      }
    });

    return filtered;
  }, [data, filterType, sortBy]);

  const exportToCSV = () => {
    if (!data) return;

    const headers = [
      "動画タイトル",
      "チャンネル名",
      "再生数",
      "高評価数",
      "コメント数",
      "動画長",
      "タイプ",
      "公開日",
    ];

    const rows = filteredVideos.map((video) => [
      video.title,
      video.channelTitle,
      video.viewCount,
      video.likeCount,
      video.commentCount,
      `${Math.floor(video.durationSeconds / 60)}:${String(video.durationSeconds % 60).padStart(2, "0")}`,
      video.isShort ? "ショート" : "通常",
      new Date(video.publishedAt).toLocaleDateString("ja-JP"),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) =>
        row
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    link.setAttribute("download", `検索結果_${data.summary.query}.csv`);
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isAuthenticated) {
    return <div className="text-center py-8">ログインしてください</div>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <p>読み込み中...</p>
      </div>
    );
  }

  if (!data || data.videos.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <p className="text-lg mb-4">動画が見つかりませんでした</p>
        <Button onClick={() => setLocation("/")} variant="outline">
          検索に戻る
        </Button>
      </div>
    );
  }

  const shortCount = data.videos.filter((v) => v.isShort).length;
  const regularCount = data.videos.filter((v) => !v.isShort).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/")}
              className="mr-2"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <TrendingUp className="w-8 h-8 text-blue-600" />
            <div>
              <h1 className="text-2xl font-bold text-slate-900">検索結果</h1>
              <p className="text-sm text-slate-600">「{data.summary.query}」</p>
            </div>
          </div>
          <Button onClick={exportToCSV} className="bg-green-600 hover:bg-green-700">
            <Download className="w-4 h-4 mr-2" />
            CSVでエクスポート
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                合計動画数
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{data.summary.totalVideos}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                ショート動画
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{shortCount}</p>
              <p className="text-xs text-slate-500">
                {((shortCount / data.summary.totalVideos) * 100).toFixed(1)}%
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                通常動画
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{regularCount}</p>
              <p className="text-xs text-slate-500">
                {((regularCount / data.summary.totalVideos) * 100).toFixed(1)}%
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                総再生数
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {(data.videos.reduce((sum, v) => sum + v.viewCount, 0) / 1000000).toFixed(1)}M
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-5 h-5" />
              フィルタと並び替え
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  動画タイプ
                </label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as "all" | "short" | "regular")}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                >
                  <option value="all">すべての動画 ({data.summary.totalVideos})</option>
                  <option value="short">ショート動画 ({shortCount})</option>
                  <option value="regular">通常動画 ({regularCount})</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  並び替え
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "views" | "likes" | "comments" | "date")}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                >
                  <option value="views">再生数（多い順）</option>
                  <option value="likes">高評価数（多い順）</option>
                  <option value="comments">コメント数（多い順）</option>
                  <option value="date">公開日（新しい順）</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>動画詳細</CardTitle>
            <CardDescription>
              {filteredVideos.length} / {data.summary.totalVideos} 件を表示中
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-3 px-4 font-semibold text-slate-700">
                      タイトル
                    </th>
                    <th className="text-left py-3 px-4 font-semibold text-slate-700">
                      チャンネル
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-slate-700">
                      再生数
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-slate-700">
                      高評価
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-slate-700">
                      コメント
                    </th>
                    <th className="text-center py-3 px-4 font-semibold text-slate-700">
                      タイプ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVideos.map((video, index) => (
                    <tr
                      key={index}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="py-3 px-4 text-slate-900">
                        <a
                          href={`https://youtube.com/watch?v=${video.videoId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline truncate block max-w-xs"
                          title={video.title}
                        >
                          {video.title}
                        </a>
                      </td>
                      <td className="py-3 px-4 text-slate-700 truncate max-w-xs">
                        <a
                          href={`https://youtube.com/channel/${video.channelId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          {video.channelTitle}
                        </a>
                      </td>
                      <td className="text-right py-3 px-4 text-slate-700 font-medium">
                        {video.viewCount.toLocaleString("ja-JP")}
                      </td>
                      <td className="text-right py-3 px-4 text-slate-700 font-medium">
                        {video.likeCount.toLocaleString("ja-JP")}
                      </td>
                      <td className="text-right py-3 px-4 text-slate-700 font-medium">
                        {video.commentCount.toLocaleString("ja-JP")}
                      </td>
                      <td className="text-center py-3 px-4">
                        <span
                          className={`inline-block px-2 py-1 rounded text-xs font-semibold ${
                            video.isShort
                              ? "bg-purple-100 text-purple-700"
                              : "bg-blue-100 text-blue-700"
                          }`}
                        >
                          {video.isShort ? "ショート" : "通常"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

