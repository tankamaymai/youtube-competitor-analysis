import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { Download, ArrowLeft, TrendingUp, Filter } from "lucide-react";
import * as XLSX from "xlsx";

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
  channelSubscribers?: number;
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
  const [isExporting, setIsExporting] = useState(false);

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
      "サムネイルURL",
      "動画タイトル",
      "チャンネル名",
      "チャンネル登録者数",
      "再生数",
      "高評価数",
      "コメント数",
      "動画長",
      "タイプ",
      "公開日",
      "再生数/登録者数比率",
    ];

    const rows = filteredVideos.map((video) => {
      const ratio = video.channelSubscribers
        ? ((video.viewCount / video.channelSubscribers) * 100).toFixed(2)
        : "N/A";
      
      return [
        video.thumbnailUrl,
        video.title,
        video.channelTitle,
        video.channelSubscribers || 0,
        video.viewCount,
        video.likeCount,
        video.commentCount,
        `${Math.floor(video.durationSeconds / 60)}:${String(video.durationSeconds % 60).padStart(2, "0")}`,
        video.isShort ? "ショート" : "通常",
        new Date(video.publishedAt).toLocaleDateString("ja-JP"),
        ratio,
      ];
    });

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

  const exportToExcel = async () => {
    if (!data) return;
    
    setIsExporting(true);

    try {
      // Excelワークブックを作成
      const workbook = XLSX.utils.book_new();
      const sheetData: any[] = [];

      // ヘッダー行を追加
      sheetData.push([
        "サムネイル",
        "動画タイトル",
        "チャンネル名",
        "チャンネル登録者数",
        "再生数",
        "高評価数",
        "コメント数",
        "動画長",
        "タイプ",
        "公開日",
        "再生数/登録者数比率",
      ]);

      // データ行を追加
      for (const video of filteredVideos) {
        const ratio = video.channelSubscribers
          ? ((video.viewCount / video.channelSubscribers) * 100).toFixed(2)
          : "N/A";

        sheetData.push([
          "[画像]", // サムネイル用プレースホルダー
          video.title,
          video.channelTitle,
          video.channelSubscribers || 0,
          video.viewCount,
          video.likeCount,
          video.commentCount,
          `${Math.floor(video.durationSeconds / 60)}:${String(video.durationSeconds % 60).padStart(2, "0")}`,
          video.isShort ? "ショート" : "通常",
          new Date(video.publishedAt).toLocaleDateString("ja-JP"),
          ratio,
        ]);
      }

      // ワークシートを作成
      const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

      // 列幅を設定
      worksheet["!cols"] = [
        { wch: 10 }, // A: サムネイル
        { wch: 35 }, // B: タイトル
        { wch: 20 }, // C: チャンネル名
        { wch: 15 }, // D: チャンネル登録者数
        { wch: 15 }, // E: 再生数
        { wch: 12 }, // F: 高評価数
        { wch: 12 }, // G: コメント数
        { wch: 10 }, // H: 動画長
        { wch: 10 }, // I: タイプ
        { wch: 12 }, // J: 公開日
        { wch: 18 }, // K: 比率
      ];

      // 画像を埋め込む処理
      const drawings: any[] = [];
      for (let i = 0; i < filteredVideos.length; i++) {
        const video = filteredVideos[i];
        const rowIndex = i + 2; // ヘッダーの下から開始

        try {
          const response = await fetch(video.thumbnailUrl);
          const blob = await response.blob();
          const reader = new FileReader();

          await new Promise((resolve) => {
            reader.onload = () => {
              const base64 = reader.result as string;
              // 画像をシートに追加
              const imageId = i + 1;
              drawings.push({
                type: "image",
                rId: imageId,
                imageData: base64,
                col: 0, // A列
                row: rowIndex - 1, // 0-indexed
                width: 100,
                height: 75,
              });
              resolve(null);
            };
            reader.readAsDataURL(blob);
          });
        } catch (error) {
          console.log(`Failed to load thumbnail for ${video.videoId}`);
        }
      }

      // ワークブックに追加
      XLSX.utils.book_append_sheet(workbook, worksheet, "検索結果");

      // Excelファイルを出力
      XLSX.writeFile(workbook, `検索結果_${data.summary.query}.xlsx`);
    } catch (error) {
      console.error("Error exporting to Excel:", error);
      alert("Excelエクスポート中にエラーが発生しました");
    } finally {
      setIsExporting(false);
    }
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
          <div className="flex gap-2">
            <Button 
              onClick={exportToCSV} 
              className="bg-blue-600 hover:bg-blue-700"
              disabled={isExporting}
            >
              <Download className="w-4 h-4 mr-2" />
              CSVでエクスポート
            </Button>
            <Button 
              onClick={exportToExcel} 
              className="bg-green-600 hover:bg-green-700"
              disabled={isExporting}
            >
              <Download className="w-4 h-4 mr-2" />
              {isExporting ? "エクスポート中..." : "Excelでエクスポート"}
            </Button>
          </div>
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
              <div className="grid grid-cols-1 gap-4">
                {filteredVideos.map((video, index) => {
                  const performanceRatio = video.channelSubscribers
                    ? ((video.viewCount / video.channelSubscribers) * 100).toFixed(2)
                    : "N/A";

                  return (
                    <div
                      key={index}
                      className="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex gap-4">
                        {/* サムネイル */}
                        <div className="flex-shrink-0">
                          <a
                            href={`https://youtube.com/watch?v=${video.videoId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block"
                          >
                            <img
                              src={video.thumbnailUrl}
                              alt={video.title}
                              className="w-32 h-24 object-cover rounded-md hover:opacity-80 transition-opacity"
                            />
                          </a>
                        </div>

                        {/* 動画情報 */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="flex-1">
                              <a
                                href={`https://youtube.com/watch?v=${video.videoId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline font-semibold line-clamp-2"
                                title={video.title}
                              >
                                {video.title}
                              </a>
                              <p className="text-sm text-slate-600 mt-1">
                                <a
                                  href={`https://youtube.com/channel/${video.channelId}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:underline"
                                >
                                  {video.channelTitle}
                                </a>
                                {video.channelSubscribers !== undefined && (
                                  <span className="ml-2 text-xs text-slate-500">
                                    ({(video.channelSubscribers / 10000).toFixed(1)}万人)
                                  </span>
                                )}
                              </p>
                            </div>
                            <span
                              className={`inline-block px-2 py-1 rounded text-xs font-semibold flex-shrink-0 ${
                                video.isShort
                                  ? "bg-purple-100 text-purple-700"
                                  : "bg-blue-100 text-blue-700"
                              }`}
                            >
                              {video.isShort ? "ショート" : "通常"}
                            </span>
                          </div>

                          {/* メトリクス */}
                          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
                            <div>
                              <p className="text-slate-600 text-xs">再生数</p>
                              <p className="font-semibold text-slate-900">
                                {video.viewCount.toLocaleString("ja-JP")}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-600 text-xs">高評価</p>
                              <p className="font-semibold text-slate-900">
                                {video.likeCount.toLocaleString("ja-JP")}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-600 text-xs">コメント</p>
                              <p className="font-semibold text-slate-900">
                                {video.commentCount.toLocaleString("ja-JP")}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-600 text-xs">動画長</p>
                              <p className="font-semibold text-slate-900">
                                {Math.floor(video.durationSeconds / 60)}:{String(video.durationSeconds % 60).padStart(2, "0")}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-600 text-xs">再生数/登録者数</p>
                              <p className="font-semibold text-slate-900">
                                {performanceRatio === "N/A" ? "N/A" : `${performanceRatio}%`}
                              </p>
                            </div>
                          </div>

                          {/* 公開日 */}
                          <p className="text-xs text-slate-500 mt-2">
                            公開日: {new Date(video.publishedAt).toLocaleDateString("ja-JP")}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

