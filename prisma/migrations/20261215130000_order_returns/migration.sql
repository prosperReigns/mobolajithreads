ALTER TABLE `Order` ADD COLUMN `completedAt` DATETIME(3) NULL;

CREATE TABLE `OrderReturn` (
  `id` VARCHAR(191) NOT NULL,
  `orderId` VARCHAR(191) NOT NULL,
  `customerId` VARCHAR(191) NOT NULL,
  `type` ENUM('RETURN','EXCHANGE') NOT NULL,
  `reason` TEXT NOT NULL,
  `conditionConfirmed` BOOLEAN NOT NULL,
  `status` ENUM('PENDING','APPROVED','REJECTED','RECEIVED','COMPLETED') NOT NULL DEFAULT 'PENDING',
  `requestedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `reviewedById` VARCHAR(191) NULL,
  `reviewedAt` DATETIME(3) NULL,
  `adminNote` TEXT NULL,
  PRIMARY KEY (`id`),
  INDEX `OrderReturn_orderId_status_idx` (`orderId`, `status`),
  INDEX `OrderReturn_customerId_requestedAt_idx` (`customerId`, `requestedAt`),
  CONSTRAINT `OrderReturn_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `OrderReturn_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `OrderReturn_reviewedById_fkey` FOREIGN KEY (`reviewedById`) REFERENCES `User` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
