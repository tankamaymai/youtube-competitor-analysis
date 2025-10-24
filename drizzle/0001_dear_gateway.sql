CREATE TABLE `analysis_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`searchQuery` varchar(512) NOT NULL,
	`channelId` varchar(255) NOT NULL,
	`channelName` varchar(255) NOT NULL,
	`subscriberCount` int NOT NULL DEFAULT 0,
	`videoCount` int NOT NULL DEFAULT 0,
	`totalViews` int NOT NULL DEFAULT 0,
	`averageViews` int NOT NULL DEFAULT 0,
	`totalLikes` int NOT NULL DEFAULT 0,
	`totalComments` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `analysis_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `youtube_channels` (
	`id` int AUTO_INCREMENT NOT NULL,
	`channelId` varchar(255) NOT NULL,
	`channelName` varchar(255) NOT NULL,
	`subscriberCount` int NOT NULL DEFAULT 0,
	`videoCount` int NOT NULL DEFAULT 0,
	`description` text,
	`thumbnailUrl` varchar(512),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `youtube_channels_id` PRIMARY KEY(`id`),
	CONSTRAINT `youtube_channels_channelId_unique` UNIQUE(`channelId`)
);
--> statement-breakpoint
CREATE TABLE `youtube_videos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`channelId` varchar(255) NOT NULL,
	`videoId` varchar(255) NOT NULL,
	`title` varchar(512) NOT NULL,
	`description` text,
	`publishedAt` timestamp NOT NULL,
	`viewCount` int NOT NULL DEFAULT 0,
	`likeCount` int NOT NULL DEFAULT 0,
	`commentCount` int NOT NULL DEFAULT 0,
	`thumbnailUrl` varchar(512),
	`performanceScore` decimal(10,4) DEFAULT '0',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `youtube_videos_id` PRIMARY KEY(`id`),
	CONSTRAINT `youtube_videos_videoId_unique` UNIQUE(`videoId`)
);
