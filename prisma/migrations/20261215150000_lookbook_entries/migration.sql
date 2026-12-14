CREATE TABLE `LookbookEntry` (
  `id` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `imageUrl` VARCHAR(191) NOT NULL,
  `publicId` VARCHAR(255) NULL,
  `altText` VARCHAR(191) NULL,
  `collection` VARCHAR(191) NULL,
  `isPublished` BOOLEAN NOT NULL DEFAULT false,
  `sortOrder` INTEGER NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `LookbookEntry_slug_key` (`slug`),
  INDEX `LookbookEntry_isPublished_sortOrder_idx` (`isPublished`, `sortOrder`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
