CREATE TABLE IF NOT EXISTS `portfolio_daily_views` (
	`portfolio_id` text NOT NULL,
	`day` text NOT NULL,
	`views` integer DEFAULT 0 NOT NULL,
	`top_referrer` text,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`portfolio_id`, `day`),
	FOREIGN KEY (`portfolio_id`) REFERENCES `portfolios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_daily_views_portfolio_day` ON `portfolio_daily_views` (`portfolio_id`,`day`);
