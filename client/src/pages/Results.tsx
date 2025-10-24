import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useState } from "react";
import { useLocation } from "wouter";
import { Download, ArrowLeft, TrendingUp } from "lucide-react";

interface VideoData {
  videoId: string;
  title: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  performanceScore: string;
  publishedAt: string;
}

interface ChannelData {
  channelId: string;
  channelName: string;
  subscriberCount: number;
}

interface ResultsData {
  channel: ChannelData;
  videos: VideoData[];
  summary: {
    totalVideos: number;
    totalViews: number;
    averageViews: number;
    totalLikes: number;
    totalComments: number;
    subscriberCount: number;
  };
}

export default function Results() {
  const { isAuthenticated } = useAuth();
  const [location, setLocation] = useLocation();
  const [data] = useState<ResultsData | null>(() => {
    const state = (location as any).state;
    return state || null;
  });

  if (!isAuthenticated) {
    return <div>Please log in</div>;
  }

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <p className="text-lg mb-4">No data available</p>
        <Button onClick={() => setLocation("/")} variant="outline">
          Go Back
        </Button>
      </div>
    );
  }

  const exportToCSV = () => {
    const headers = [
      "Video Title",
      "Views",
      "Likes",
      "Comments",
      "Performance Score",
      "Published Date",
    ];

    const rows = data.videos.map((video) => [
      video.title,
      video.viewCount,
      video.likeCount,
      video.commentCount,
      video.performanceScore,
      new Date(video.publishedAt).toLocaleDateString(),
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
    link.setAttribute(
      "download",
      `${data.channel.channelName}_analysis.csv`
    );
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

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
            <h1 className="text-2xl font-bold text-slate-900">Analysis Results</h1>
          </div>
          <Button onClick={exportToCSV} className="bg-green-600 hover:bg-green-700">
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Channel
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{data.channel.channelName}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Total Views
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {data.summary.totalViews.toLocaleString()}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Average Views
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {data.summary.averageViews.toLocaleString()}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Subscribers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {data.summary.subscriberCount.toLocaleString()}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Video Performance Details</CardTitle>
            <CardDescription>
              {data.summary.totalVideos} videos analyzed
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-3 px-4 font-semibold text-slate-700">
                      Title
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-slate-700">
                      Views
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-slate-700">
                      Likes
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-slate-700">
                      Comments
                    </th>
                    <th className="text-right py-3 px-4 font-semibold text-slate-700">
                      Performance Score
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.videos.map((video, index) => (
                    <tr
                      key={index}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="py-3 px-4 text-slate-900">
                        <a
                          href={`https://youtube.com/watch?v=${video.videoId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline truncate block"
                        >
                          {video.title}
                        </a>
                      </td>
                      <td className="text-right py-3 px-4 text-slate-700 font-medium">
                        {video.viewCount.toLocaleString()}
                      </td>
                      <td className="text-right py-3 px-4 text-slate-700 font-medium">
                        {video.likeCount.toLocaleString()}
                      </td>
                      <td className="text-right py-3 px-4 text-slate-700 font-medium">
                        {video.commentCount.toLocaleString()}
                      </td>
                      <td className="text-right py-3 px-4 text-slate-700 font-medium">
                        {parseFloat(video.performanceScore).toFixed(2)}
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
