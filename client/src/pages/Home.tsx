import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_TITLE, getLoginUrl } from "@/const";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Loader2, Search, TrendingUp, Filter } from "lucide-react";
import { useLocation } from "wouter";

const COUNTRY_CODES = [
  { code: "JP", name: "日本" },
  { code: "US", name: "アメリカ" },
  { code: "GB", name: "イギリス" },
  { code: "DE", name: "ドイツ" },
  { code: "FR", name: "フランス" },
  { code: "KR", name: "韓国" },
  { code: "CN", name: "中国" },
  { code: "IN", name: "インド" },
  { code: "BR", name: "ブラジル" },
  { code: "MX", name: "メキシコ" },
];

const VIDEO_DURATIONS = [
  { value: "any", label: "すべての長さ" },
  { value: "short", label: "短い (4分未満)" },
  { value: "medium", label: "中程度 (4～20分)" },
  { value: "long", label: "長い (20分以上)" },
];

const PUBLISHED_PERIODS = [
  { value: "any", label: "すべての期間" },
  { value: "7", label: "過去7日間" },
  { value: "14", label: "過去14日間" },
  { value: "30", label: "過去30日間" },
  { value: "90", label: "過去90日間" },
  { value: "180", label: "過去180日間" },
];

const KEYWORD_SUGGESTIONS = [
  "ゲーム",
  "音楽",
  "料理",
  "メイク",
  "旅行",
  "VLOG",
  "チュートリアル",
  "レビュー",
];

export default function Home() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [selectedDuration, setSelectedDuration] = useState("any");
  const [maxResults, setMaxResults] = useState(100);
  const [publishedAfterDays, setPublishedAfterDays] = useState("any");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showFilters, setShowFilters] = useState(true);
  const [minSubscribers, setMinSubscribers] = useState<string>("");
  const [maxSubscribers, setMaxSubscribers] = useState<string>("");

  const searchVideosMutation = trpc.youtube.searchVideos.useMutation({
    onSuccess: (data) => {
      // useLocation で state を渡すのではなく、sessionStorage を使用
      sessionStorage.setItem("searchResults", JSON.stringify(data));
      setLocation("/search-results");
    },
    onError: (error) => {
      console.error("Search error:", error);
      alert("検索エラー: " + error.message);
    },
  });

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    const publishedAfter = publishedAfterDays !== "any" 
      ? new Date(Date.now() - parseInt(publishedAfterDays) * 24 * 60 * 60 * 1000).toISOString()
      : undefined;

    searchVideosMutation.mutate({
      query: searchQuery.trim(),
      regionCode: selectedCountry || undefined,
      videoDuration: selectedDuration as "any" | "short" | "medium" | "long",
      maxResults,
      publishedAfter,
      minSubscribers: minSubscribers ? parseInt(minSubscribers) : undefined,
      maxSubscribers: maxSubscribers ? parseInt(maxSubscribers) : undefined,
    });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 px-4">
        <div className="text-center max-w-md">
          <TrendingUp className="w-16 h-16 mx-auto mb-6 text-blue-600" />
          <h1 className="text-4xl font-bold text-slate-900 mb-4">{APP_TITLE}</h1>
          <p className="text-lg text-slate-600 mb-8">
            YouTubeの動画やチャンネルを分析して、パフォーマンス指標を把握しましょう
          </p>
          <Button
            onClick={() => window.location.href = getLoginUrl()}
            size="lg"
            className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-6 text-lg"
          >
            ログインして開始
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <TrendingUp className="w-8 h-8 text-blue-600" />
            <h1 className="text-2xl font-bold text-slate-900">{APP_TITLE}</h1>
          </div>
          <div className="text-sm text-slate-600">
            {user?.name && <span>ようこそ、{user.name}さん</span>}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-1">
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="w-5 h-5" />
                  動画を検索
                </CardTitle>
                <CardDescription>
                  YouTubeの動画を検索して分析します
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSearch} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      検索キーワード
                    </label>
                    <div className="relative">
                      <Input
                        type="text"
                        placeholder="例：ゲーム、音楽、チュートリアル"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onFocus={() => setShowSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                        disabled={searchVideosMutation.isPending}
                        className="w-full"
                      />
                      {showSuggestions && searchQuery.length === 0 && (
                        <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg">
                          <div className="p-2 text-xs text-slate-500 border-b">人気のキーワード</div>
                          {KEYWORD_SUGGESTIONS.map((keyword) => (
                            <button
                              key={keyword}
                              type="button"
                              onClick={() => {
                                setSearchQuery(keyword);
                                setShowSuggestions(false);
                              }}
                              className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 transition-colors"
                            >
                              {keyword}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowFilters(!showFilters)}
                      className="w-full"
                    >
                      <Filter className="w-4 h-4 mr-2" />
                      {showFilters ? "フィルタを非表示" : "フィルタを表示"}
                    </Button>
                  </div>

                  {showFilters && (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          国
                        </label>
                        <select
                          value={selectedCountry}
                          onChange={(e) => setSelectedCountry(e.target.value)}
                          disabled={searchVideosMutation.isPending}
                          className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                        >
                          <option value="">すべての国</option>
                          {COUNTRY_CODES.map((country) => (
                            <option key={country.code} value={country.code}>
                              {country.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          動画の長さ
                        </label>
                        <select
                          value={selectedDuration}
                          onChange={(e) => setSelectedDuration(e.target.value)}
                          disabled={searchVideosMutation.isPending}
                          className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                        >
                          {VIDEO_DURATIONS.map((duration) => (
                            <option key={duration.value} value={duration.value}>
                              {duration.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          公開期間
                        </label>
                        <select
                          value={publishedAfterDays}
                          onChange={(e) => setPublishedAfterDays(e.target.value)}
                          disabled={searchVideosMutation.isPending}
                          className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
                        >
                          {PUBLISHED_PERIODS.map((period) => (
                            <option key={period.value} value={period.value}>
                              {period.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          チャンネル登録者数 (最小)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          placeholder="例: 10000"
                          value={minSubscribers}
                          onChange={(e) => setMinSubscribers(e.target.value)}
                          disabled={searchVideosMutation.isPending}
                          className="w-full"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          チャンネル登録者数 (最大)
                        </label>
                        <Input
                          type="number"
                          min="0"
                          placeholder="例: 1000000"
                          value={maxSubscribers}
                          onChange={(e) => setMaxSubscribers(e.target.value)}
                          disabled={searchVideosMutation.isPending}
                          className="w-full"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          取得件数 (1～100)
                        </label>
                        <Input
                          type="number"
                          min="1"
                          max="100"
                          value={maxResults}
                          onChange={(e) => setMaxResults(Math.min(100, parseInt(e.target.value) || 1))}
                          disabled={searchVideosMutation.isPending}
                          className="w-full"
                        />
                      </div>
                    </>
                  )}

                  <Button
                    type="submit"
                    disabled={searchVideosMutation.isPending || !searchQuery.trim()}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {searchVideosMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        検索中...
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4 mr-2" />
                        検索
                      </>
                    )}
                  </Button>

                  {searchVideosMutation.error && (
                    <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700">
                      エラー: {searchVideosMutation.error.message}
                    </div>
                  )}
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-3 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>高度な検索機能</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-slate-700">
                <div>
                  <h3 className="font-semibold mb-2">キーワード検索</h3>
                  <p className="text-sm">
                    キーワード、トピック、チャンネル名で動画を検索します。トレンド動画を見つけて、何が伸びているのかを分析できます。
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold mb-2">国別フィルタリング</h3>
                  <p className="text-sm">
                    国を指定して動画を絞り込みます。地域別のトレンドを把握し、各市場でどのようなコンテンツが人気なのかを分析できます。
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold mb-2">動画長フィルタリング</h3>
                  <p className="text-sm">
                    ショート動画（60秒以下）と通常動画を分別します。コンテンツタイプ別のパフォーマンス差を分析できます。
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>分析指標</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">再生数</p>
                    <p className="text-slate-600">動画の総再生数</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">高評価数</p>
                    <p className="text-slate-600">エンゲージメント指標</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">コメント数</p>
                    <p className="text-slate-600">視聴者の反応</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">動画長</p>
                    <p className="text-slate-600">動画タイプの分類</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>使い方</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-slate-700 space-y-3">
                <div>
                  <p className="font-semibold">1. 検索キーワードを入力</p>
                  <p>「ゲーム」「音楽」「チュートリアル」など、キーワードを入力します。</p>
                </div>
                <div>
                  <p className="font-semibold">2. フィルタを設定（オプション）</p>
                  <p>国と動画長を指定して、検索結果を絞り込みます。</p>
                </div>
                <div>
                  <p className="font-semibold">3. 結果を確認</p>
                  <p>各動画の詳細指標を確認し、CSVでエクスポートできます。</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

