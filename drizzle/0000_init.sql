CREATE TABLE `comments` (
	`id` char(36) NOT NULL,
	`review_id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`body` varchar(200) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `follows` (
	`follower_id` char(36) NOT NULL,
	`followee_id` char(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `follows_follower_id_followee_id_pk` PRIMARY KEY(`follower_id`,`followee_id`)
);
--> statement-breakpoint
CREATE TABLE `likes` (
	`user_id` char(36) NOT NULL,
	`review_id` char(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `likes_user_id_review_id_pk` PRIMARY KEY(`user_id`,`review_id`)
);
--> statement-breakpoint
CREATE TABLE `photos` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`data` mediumblob NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `photos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`kind` enum('cafe','powder') NOT NULL,
	`name` varchar(80) NOT NULL,
	`menu` varchar(80) NOT NULL DEFAULT '',
	`drink` enum('latte','usucha','koicha','strawberry','dirty','coconut','yuzu','hojicha','powder') NOT NULL,
	`price` int,
	`link` varchar(1000),
	`umami` decimal(2,1) NOT NULL,
	`strong` decimal(2,1) NOT NULL,
	`aroma` decimal(2,1) NOT NULL,
	`color` decimal(2,1) NOT NULL,
	`value` decimal(2,1) NOT NULL,
	`vibe` decimal(2,1),
	`sweet` smallint,
	`milk` varchar(30) NOT NULL DEFAULT '',
	`grade` varchar(20) NOT NULL DEFAULT '',
	`tags` json NOT NULL,
	`body` varchar(240) NOT NULL DEFAULT '',
	`photo_id` char(36),
	`tier` enum('S','A','B','C','D'),
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`),
	CONSTRAINT `reviews_scores` CHECK(`reviews`.`umami` between 1 and 5 and `reviews`.`strong` between 1 and 5 and `reviews`.`aroma` between 1 and 5 and `reviews`.`color` between 1 and 5 and `reviews`.`value` between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` char(64) NOT NULL,
	`user_id` char(36) NOT NULL,
	`expires_at` datetime NOT NULL,
	CONSTRAINT `sessions_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `top_lists` (
	`user_id` char(36) NOT NULL,
	`n` smallint NOT NULL,
	`review_ids` json NOT NULL,
	CONSTRAINT `top_lists_user_id_n_pk` PRIMARY KEY(`user_id`,`n`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` char(36) NOT NULL,
	`email` varchar(254) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`handle` varchar(24) NOT NULL,
	`display_name` varchar(40) NOT NULL,
	`bio` varchar(120) NOT NULL DEFAULT '',
	`hue` smallint NOT NULL DEFAULT 120,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`),
	CONSTRAINT `users_handle_unique` UNIQUE(`handle`)
);
--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_review_id_reviews_id_fk` FOREIGN KEY (`review_id`) REFERENCES `reviews`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follows` ADD CONSTRAINT `follows_follower_id_users_id_fk` FOREIGN KEY (`follower_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `follows` ADD CONSTRAINT `follows_followee_id_users_id_fk` FOREIGN KEY (`followee_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `likes` ADD CONSTRAINT `likes_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `likes` ADD CONSTRAINT `likes_review_id_reviews_id_fk` FOREIGN KEY (`review_id`) REFERENCES `reviews`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `photos` ADD CONSTRAINT `photos_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_photo_id_photos_id_fk` FOREIGN KEY (`photo_id`) REFERENCES `photos`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `top_lists` ADD CONSTRAINT `top_lists_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `comments_review_idx` ON `comments` (`review_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `reviews_created_idx` ON `reviews` (`created_at`);--> statement-breakpoint
CREATE INDEX `reviews_user_idx` ON `reviews` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `sessions_expires_idx` ON `sessions` (`expires_at`);