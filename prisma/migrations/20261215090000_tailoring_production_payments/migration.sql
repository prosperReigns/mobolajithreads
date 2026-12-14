ALTER TABLE `TailoringRequest`
  ADD COLUMN `productionDueAt` DATETIME(3) NULL;

ALTER TABLE `TailoringQuote`
  ADD COLUMN `amountPaid` DECIMAL(12,2) NOT NULL DEFAULT 0;

CREATE TABLE `TailoringUpdate` (
  `id` VARCHAR(191) NOT NULL,
  `requestId` VARCHAR(191) NOT NULL,
  `status` ENUM('SUBMITTED','UNDER_REVIEW','AWAITING_CUSTOMER','QUOTED','ACCEPTED','IN_PRODUCTION','FITTING','ADJUSTMENT','READY','COMPLETED','DECLINED','CANCELLED') NOT NULL,
  `message` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `TailoringUpdate_requestId_createdAt_idx` (`requestId`,`createdAt`),
  CONSTRAINT `TailoringUpdate_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `TailoringRequest`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
