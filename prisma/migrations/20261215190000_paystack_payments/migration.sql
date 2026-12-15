ALTER TABLE `Payment`
  MODIFY COLUMN `status` ENUM('PENDING','SUCCESS','FAILED','REFUNDED','REQUIRES_VERIFICATION','REQUIRES_REVIEW') NOT NULL DEFAULT 'PENDING',
  ADD COLUMN `providerTransactionId` VARCHAR(191) NULL,
  ADD COLUMN `gatewayAccessCode` VARCHAR(191) NULL,
  ADD COLUMN `initializedAt` DATETIME(3) NULL,
  ADD COLUMN `failureReason` TEXT NULL;

ALTER TABLE `Payment`
  ADD INDEX `Payment_tailoringQuoteId_status_idx` (`tailoringQuoteId`, `status`);

CREATE TABLE `PaymentWebhookEvent` (
  `id` VARCHAR(191) NOT NULL,
  `provider` VARCHAR(40) NOT NULL,
  `eventKey` VARCHAR(191) NOT NULL,
  `eventType` VARCHAR(100) NOT NULL,
  `reference` VARCHAR(120) NULL,
  `payload` JSON NOT NULL,
  `status` ENUM('PROCESSING','PROCESSED','FAILED') NOT NULL DEFAULT 'PROCESSING',
  `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `processedAt` DATETIME(3) NULL,
  `errorMessage` TEXT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `PaymentWebhookEvent_provider_eventKey_key` (`provider`, `eventKey`),
  INDEX `PaymentWebhookEvent_status_receivedAt_idx` (`status`, `receivedAt`),
  INDEX `PaymentWebhookEvent_reference_idx` (`reference`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
