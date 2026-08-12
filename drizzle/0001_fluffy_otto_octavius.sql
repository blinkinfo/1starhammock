CREATE TABLE `reviewClaimEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`claimId` int NOT NULL,
	`actorUserId` int,
	`eventType` varchar(50) NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reviewClaimEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reviewClaims` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`reviewerName` varchar(200) NOT NULL,
	`googleProfileHash` varchar(64) NOT NULL,
	`reviewFingerprint` varchar(64) NOT NULL,
	`reviewTextHash` varchar(64) NOT NULL,
	`reviewText` text NOT NULL,
	`starRating` int NOT NULL,
	`evidenceStorageKey` varchar(512) NOT NULL,
	`evidenceMimeType` varchar(50) NOT NULL,
	`evidenceHash` varchar(64) NOT NULL,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`validationVerdict` enum('pending','likely_valid','needs_review','rejected') NOT NULL DEFAULT 'pending',
	`validationScore` int,
	`validationSummary` text,
	`decisionNotes` text,
	`reviewedByUserId` int,
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `reviewClaims_id` PRIMARY KEY(`id`),
	CONSTRAINT `reviewClaims_profileHash_unique` UNIQUE(`googleProfileHash`),
	CONSTRAINT `reviewClaims_fingerprint_unique` UNIQUE(`reviewFingerprint`)
);
--> statement-breakpoint
CREATE INDEX `reviewClaimEvents_claim_created_idx` ON `reviewClaimEvents` (`claimId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `reviewClaims_user_created_idx` ON `reviewClaims` (`userId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `reviewClaims_status_created_idx` ON `reviewClaims` (`status`,`createdAt`);