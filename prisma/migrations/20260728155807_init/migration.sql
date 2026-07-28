-- CreateTable
CREATE TABLE `Organisation` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `type` ENUM('STATE', 'DIVISION', 'DISTRICT', 'APMC') NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameMr` VARCHAR(191) NOT NULL,
    `district` VARCHAR(191) NULL,
    `address` TEXT NULL,
    `parentId` VARCHAR(191) NULL,

    UNIQUE INDEX `Organisation_code_key`(`code`),
    INDEX `Organisation_parentId_idx`(`parentId`),
    INDEX `Organisation_type_idx`(`type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LocationNode` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `organisationId` VARCHAR(191) NOT NULL,
    `parentId` VARCHAR(191) NULL,
    `type` ENUM('YARD', 'BUILDING', 'FLOOR', 'ROOM', 'GATE', 'PLATFORM', 'OPEN_AREA') NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameMr` VARCHAR(191) NOT NULL,
    `latitude` DECIMAL(10, 7) NULL,
    `longitude` DECIMAL(10, 7) NULL,

    INDEX `LocationNode_organisationId_idx`(`organisationId`),
    INDEX `LocationNode_parentId_idx`(`parentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Department` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameMr` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Department_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Employee` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `empCode` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameMr` VARCHAR(191) NOT NULL,
    `designation` VARCHAR(191) NOT NULL,
    `designationMr` VARCHAR(191) NULL,
    `departmentId` VARCHAR(191) NULL,
    `organisationId` VARCHAR(191) NOT NULL,
    `mobile` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `Employee_empCode_key`(`empCode`),
    INDEX `Employee_organisationId_idx`(`organisationId`),
    INDEX `Employee_departmentId_idx`(`departmentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Role` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameMr` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Role_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Permission` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Permission_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RolePermission` (
    `roleId` VARCHAR(191) NOT NULL,
    `permissionId` VARCHAR(191) NOT NULL,

    PRIMARY KEY (`roleId`, `permissionId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `username` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NULL,
    `roleId` VARCHAR(191) NOT NULL,
    `lastLogin` DATETIME(3) NULL,
    `mfaEnabled` BOOLEAN NOT NULL DEFAULT false,
    `mfaSecret` VARCHAR(191) NULL,
    `locale` VARCHAR(191) NOT NULL DEFAULT 'en',
    `workDate` DATETIME(3) NULL,
    `pinnedTiles` JSON NULL,
    `recentTiles` JSON NULL,

    UNIQUE INDEX `User_username_key`(`username`),
    UNIQUE INDEX `User_employeeId_key`(`employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Vendor` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `gstin` VARCHAR(191) NULL,
    `pan` VARCHAR(191) NULL,
    `contactPerson` VARCHAR(191) NULL,
    `mobile` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `address` TEXT NULL,
    `category` VARCHAR(191) NULL,
    `rating` DECIMAL(3, 1) NULL,
    `isBlacklisted` BOOLEAN NOT NULL DEFAULT false,
    `empanelmentExpiry` DATETIME(3) NULL,

    UNIQUE INDEX `Vendor_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AssetCategory` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameMr` VARCHAR(191) NOT NULL,
    `parentId` VARCHAR(191) NULL,
    `defaultUsefulLifeYears` INTEGER NULL,
    `defaultDepreciationMethod` ENUM('SLM', 'WDV') NULL,
    `requiresCalibration` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `AssetCategory_code_key`(`code`),
    INDEX `AssetCategory_parentId_idx`(`parentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Asset` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `assetCode` VARCHAR(191) NOT NULL,
    `shortId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameMr` VARCHAR(191) NOT NULL,
    `categoryId` VARCHAR(191) NOT NULL,
    `organisationId` VARCHAR(191) NOT NULL,
    `locationId` VARCHAR(191) NULL,
    `departmentId` VARCHAR(191) NULL,
    `status` ENUM('IN_STORE', 'ASSIGNED', 'IN_USE', 'UNDER_MAINTENANCE', 'IDLE', 'IN_TRANSIT', 'LOST', 'SCRAP_PROPOSED', 'DISPOSED', 'WRITTEN_OFF') NOT NULL DEFAULT 'IN_STORE',
    `condition` ENUM('NEW', 'GOOD', 'FAIR', 'POOR', 'UNSERVICEABLE') NOT NULL DEFAULT 'GOOD',
    `criticality` ENUM('CRITICAL', 'HIGH', 'MEDIUM', 'LOW') NOT NULL DEFAULT 'MEDIUM',
    `serialNo` VARCHAR(191) NULL,
    `model` VARCHAR(191) NULL,
    `manufacturer` VARCHAR(191) NULL,
    `purchaseDate` DATETIME(3) NULL,
    `purchaseOrderNo` VARCHAR(191) NULL,
    `invoiceNo` VARCHAR(191) NULL,
    `purchaseCost` DECIMAL(14, 2) NULL,
    `gstAmount` DECIMAL(14, 2) NULL,
    `capitalisedValue` DECIMAL(14, 2) NULL,
    `vendorId` VARCHAR(191) NULL,
    `fundingSource` ENUM('STATE_PLAN', 'CENTRAL_SCHEME', 'APMC_OWN_FUND', 'RKVY', 'AMRUT', 'CSR', 'OTHER') NOT NULL DEFAULT 'APMC_OWN_FUND',
    `warrantyStart` DATETIME(3) NULL,
    `warrantyEnd` DATETIME(3) NULL,
    `amcStart` DATETIME(3) NULL,
    `amcEnd` DATETIME(3) NULL,
    `usefulLifeYears` INTEGER NULL,
    `salvageValue` DECIMAL(14, 2) NULL,
    `depreciationMethod` ENUM('SLM', 'WDV') NOT NULL DEFAULT 'SLM',
    `currentBookValue` DECIMAL(14, 2) NULL,
    `insurancePolicyNo` VARCHAR(191) NULL,
    `insuranceExpiry` DATETIME(3) NULL,
    `parentAssetId` VARCHAR(191) NULL,
    `qrPayload` VARCHAR(191) NULL,
    `barcodeValue` VARCHAR(191) NULL,
    `photoUrl` VARCHAR(191) NULL,
    `latitude` DECIMAL(10, 7) NULL,
    `longitude` DECIMAL(10, 7) NULL,
    `lastAuditedAt` DATETIME(3) NULL,
    `lastMovementAt` DATETIME(3) NULL,
    `customFields` JSON NULL,

    UNIQUE INDEX `Asset_assetCode_key`(`assetCode`),
    UNIQUE INDEX `Asset_shortId_key`(`shortId`),
    INDEX `Asset_organisationId_status_idx`(`organisationId`, `status`),
    INDEX `Asset_categoryId_idx`(`categoryId`),
    INDEX `Asset_locationId_idx`(`locationId`),
    INDEX `Asset_lastMovementAt_idx`(`lastMovementAt`),
    FULLTEXT INDEX `Asset_name_serialNo_model_idx`(`name`, `serialNo`, `model`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AssetAttachment` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `type` ENUM('INVOICE', 'WARRANTY', 'PHOTO', 'MANUAL', 'AMC', 'INSURANCE', 'DISPOSAL_ORDER', 'OTHER') NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `fileUrl` VARCHAR(191) NOT NULL,
    `mimeType` VARCHAR(191) NULL,
    `sizeKb` INTEGER NULL,

    INDEX `AssetAttachment_assetId_idx`(`assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AssetStatusHistory` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `assetId` VARCHAR(191) NOT NULL,
    `fromStatus` ENUM('IN_STORE', 'ASSIGNED', 'IN_USE', 'UNDER_MAINTENANCE', 'IDLE', 'IN_TRANSIT', 'LOST', 'SCRAP_PROPOSED', 'DISPOSED', 'WRITTEN_OFF') NULL,
    `toStatus` ENUM('IN_STORE', 'ASSIGNED', 'IN_USE', 'UNDER_MAINTENANCE', 'IDLE', 'IN_TRANSIT', 'LOST', 'SCRAP_PROPOSED', 'DISPOSED', 'WRITTEN_OFF') NOT NULL,
    `reason` TEXT NULL,
    `actorId` VARCHAR(191) NULL,

    INDEX `AssetStatusHistory_assetId_idx`(`assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Assignment` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `assigneeType` ENUM('EMPLOYEE', 'DEPARTMENT', 'LOCATION') NOT NULL,
    `employeeId` VARCHAR(191) NULL,
    `departmentId` VARCHAR(191) NULL,
    `locationNodeId` VARCHAR(191) NULL,
    `issuedAt` DATETIME(3) NOT NULL,
    `dueAt` DATETIME(3) NULL,
    `returnedAt` DATETIME(3) NULL,
    `issueCondition` ENUM('NEW', 'GOOD', 'FAIR', 'POOR', 'UNSERVICEABLE') NOT NULL DEFAULT 'GOOD',
    `returnCondition` ENUM('NEW', 'GOOD', 'FAIR', 'POOR', 'UNSERVICEABLE') NULL,
    `acknowledgement` TEXT NULL,
    `remarks` TEXT NULL,
    `memoNo` VARCHAR(191) NULL,

    UNIQUE INDEX `Assignment_memoNo_key`(`memoNo`),
    INDEX `Assignment_assetId_returnedAt_idx`(`assetId`, `returnedAt`),
    INDEX `Assignment_employeeId_idx`(`employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Transfer` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `transferNo` VARCHAR(191) NOT NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `fromOrgId` VARCHAR(191) NOT NULL,
    `toOrgId` VARCHAR(191) NOT NULL,
    `fromLocationId` VARCHAR(191) NULL,
    `toLocationId` VARCHAR(191) NULL,
    `requestedById` VARCHAR(191) NULL,
    `approvedById` VARCHAR(191) NULL,
    `dispatchedAt` DATETIME(3) NULL,
    `receivedAt` DATETIME(3) NULL,
    `dispatchCondition` ENUM('NEW', 'GOOD', 'FAIR', 'POOR', 'UNSERVICEABLE') NULL,
    `receivedCondition` ENUM('NEW', 'GOOD', 'FAIR', 'POOR', 'UNSERVICEABLE') NULL,
    `discrepancyNote` TEXT NULL,
    `status` ENUM('REQUESTED', 'APPROVED', 'IN_TRANSIT', 'RECEIVED', 'REJECTED') NOT NULL DEFAULT 'REQUESTED',
    `reason` TEXT NULL,

    UNIQUE INDEX `Transfer_transferNo_key`(`transferNo`),
    INDEX `Transfer_assetId_idx`(`assetId`),
    INDEX `Transfer_status_idx`(`status`),
    INDEX `Transfer_fromOrgId_idx`(`fromOrgId`),
    INDEX `Transfer_toOrgId_idx`(`toOrgId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GatePass` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `gatePassNo` VARCHAR(191) NOT NULL,
    `transferId` VARCHAR(191) NOT NULL,
    `issuedById` VARCHAR(191) NULL,
    `validUntil` DATETIME(3) NULL,
    `qrPayload` VARCHAR(191) NULL,

    UNIQUE INDEX `GatePass_gatePassNo_key`(`gatePassNo`),
    UNIQUE INDEX `GatePass_transferId_key`(`transferId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MaintenanceSchedule` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `name` VARCHAR(191) NOT NULL,
    `type` ENUM('PREVENTIVE', 'CALIBRATION', 'INSPECTION') NOT NULL,
    `assetId` VARCHAR(191) NULL,
    `categoryId` VARCHAR(191) NULL,
    `frequencyDays` INTEGER NOT NULL,
    `leadTimeDays` INTEGER NOT NULL DEFAULT 7,
    `nextDueDate` DATETIME(3) NOT NULL,
    `checklistTemplate` JSON NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    INDEX `MaintenanceSchedule_nextDueDate_idx`(`nextDueDate`),
    INDEX `MaintenanceSchedule_assetId_idx`(`assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkOrder` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `woNumber` VARCHAR(191) NOT NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `scheduleId` VARCHAR(191) NULL,
    `type` ENUM('PREVENTIVE', 'BREAKDOWN', 'CALIBRATION', 'INSPECTION') NOT NULL,
    `priority` ENUM('CRITICAL', 'HIGH', 'MEDIUM', 'LOW') NOT NULL DEFAULT 'MEDIUM',
    `reportedById` VARCHAR(191) NULL,
    `reportedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `description` TEXT NOT NULL,
    `assignedToEmployeeId` VARCHAR(191) NULL,
    `vendorId` VARCHAR(191) NULL,
    `scheduledDate` DATETIME(3) NULL,
    `slaDueAt` DATETIME(3) NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `downtimeHours` DECIMAL(8, 2) NULL,
    `labourCost` DECIMAL(12, 2) NULL,
    `partsCost` DECIMAL(12, 2) NULL,
    `totalCost` DECIMAL(12, 2) NULL,
    `chargeableToVendor` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'VERIFIED', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
    `rootCause` TEXT NULL,
    `resolution` TEXT NULL,
    `photoUrl` VARCHAR(191) NULL,

    UNIQUE INDEX `WorkOrder_woNumber_key`(`woNumber`),
    INDEX `WorkOrder_status_scheduledDate_idx`(`status`, `scheduledDate`),
    INDEX `WorkOrder_assetId_idx`(`assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkOrderChecklistItem` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `workOrderId` VARCHAR(191) NOT NULL,
    `itemText` VARCHAR(191) NOT NULL,
    `itemTextMr` VARCHAR(191) NULL,
    `result` ENUM('PASS', 'FAIL', 'NA') NULL,
    `remark` TEXT NULL,
    `photoUrl` VARCHAR(191) NULL,

    INDEX `WorkOrderChecklistItem_workOrderId_idx`(`workOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SparePart` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `nameMr` VARCHAR(191) NULL,
    `unit` VARCHAR(191) NOT NULL DEFAULT 'NOS',
    `unitCost` DECIMAL(12, 2) NULL,
    `stockQty` DECIMAL(12, 2) NOT NULL DEFAULT 0,

    UNIQUE INDEX `SparePart_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SparePartConsumption` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `workOrderId` VARCHAR(191) NOT NULL,
    `sparePartId` VARCHAR(191) NOT NULL,
    `quantity` DECIMAL(12, 2) NOT NULL,
    `cost` DECIMAL(12, 2) NULL,

    INDEX `SparePartConsumption_workOrderId_idx`(`workOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditCycle` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `name` VARCHAR(191) NOT NULL,
    `organisationId` VARCHAR(191) NOT NULL,
    `scopeLocationId` VARCHAR(191) NULL,
    `scopeCategoryId` VARCHAR(191) NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `status` ENUM('PLANNED', 'IN_PROGRESS', 'CLOSED') NOT NULL DEFAULT 'PLANNED',
    `closedById` VARCHAR(191) NULL,
    `closedAt` DATETIME(3) NULL,
    `reportUrl` VARCHAR(191) NULL,

    INDEX `AuditCycle_organisationId_status_idx`(`organisationId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLine` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `auditCycleId` VARCHAR(191) NOT NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `expectedLocationId` VARCHAR(191) NULL,
    `scannedLocationId` VARCHAR(191) NULL,
    `scannedById` VARCHAR(191) NULL,
    `scannedAt` DATETIME(3) NULL,
    `result` ENUM('FOUND', 'NOT_FOUND', 'MISPLACED', 'CONDITION_CHANGED', 'UNTAGGED_EXTRA') NULL,
    `remark` TEXT NULL,
    `photoUrl` VARCHAR(191) NULL,

    INDEX `AuditLine_auditCycleId_result_idx`(`auditCycleId`, `result`),
    UNIQUE INDEX `AuditLine_auditCycleId_assetId_key`(`auditCycleId`, `assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DisposalRequest` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `requestNo` VARCHAR(191) NOT NULL,
    `organisationId` VARCHAR(191) NOT NULL,
    `proposedById` VARCHAR(191) NULL,
    `reason` ENUM('OBSOLETE', 'BEYOND_ECONOMIC_REPAIR', 'DAMAGED', 'LOST', 'SURPLUS') NOT NULL,
    `technicalCommitteeRemark` TEXT NULL,
    `reservePrice` DECIMAL(14, 2) NULL,
    `method` ENUM('AUCTION', 'E_AUCTION', 'BUYBACK', 'SCRAP_SALE', 'TRANSFER', 'WRITE_OFF') NOT NULL,
    `status` ENUM('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'COMPLETED') NOT NULL DEFAULT 'DRAFT',
    `currentApprovalStep` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `DisposalRequest_requestNo_key`(`requestNo`),
    INDEX `DisposalRequest_organisationId_status_idx`(`organisationId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DisposalItem` (
    `id` VARCHAR(191) NOT NULL,
    `disposalRequestId` VARCHAR(191) NOT NULL,
    `assetId` VARCHAR(191) NOT NULL,
    `bookValueAtProposal` DECIMAL(14, 2) NULL,

    UNIQUE INDEX `DisposalItem_disposalRequestId_assetId_key`(`disposalRequestId`, `assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DisposalApproval` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `disposalRequestId` VARCHAR(191) NOT NULL,
    `stepNo` INTEGER NOT NULL,
    `approverRole` VARCHAR(191) NOT NULL,
    `approverId` VARCHAR(191) NULL,
    `action` ENUM('PENDING', 'APPROVED', 'REJECTED', 'RETURNED') NOT NULL DEFAULT 'PENDING',
    `remark` TEXT NULL,
    `actedAt` DATETIME(3) NULL,

    UNIQUE INDEX `DisposalApproval_disposalRequestId_stepNo_key`(`disposalRequestId`, `stepNo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DisposalRealisation` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `disposalRequestId` VARCHAR(191) NOT NULL,
    `saleDate` DATETIME(3) NOT NULL,
    `buyerName` VARCHAR(191) NOT NULL,
    `buyerGstin` VARCHAR(191) NULL,
    `realisedAmount` DECIMAL(14, 2) NOT NULL,
    `receiptNo` VARCHAR(191) NULL,
    `receiptUrl` VARCHAR(191) NULL,

    UNIQUE INDEX `DisposalRealisation_disposalRequestId_key`(`disposalRequestId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProcurementIntent` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `createdById` VARCHAR(191) NULL,
    `updatedById` VARCHAR(191) NULL,
    `deletedAt` DATETIME(3) NULL,
    `intentNo` VARCHAR(191) NOT NULL,
    `organisationId` VARCHAR(191) NOT NULL,
    `requestedItem` VARCHAR(191) NOT NULL,
    `categoryId` VARCHAR(191) NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `estimatedUnitCost` DECIMAL(14, 2) NULL,
    `justification` TEXT NULL,
    `status` ENUM('DRAFT', 'AVAILABILITY_CHECKED', 'JUSTIFIED', 'CONVERTED_TO_TRANSFER', 'APPROVED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `matchedIdleAssetIds` JSON NULL,
    `suppressedPurchaseValue` DECIMAL(14, 2) NULL,
    `outcomeNote` TEXT NULL,

    UNIQUE INDEX `ProcurementIntent_intentNo_key`(`intentNo`),
    INDEX `ProcurementIntent_organisationId_status_idx`(`organisationId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FinancialYear` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `isLocked` BOOLEAN NOT NULL DEFAULT false,
    `lockedById` VARCHAR(191) NULL,
    `lockedAt` DATETIME(3) NULL,
    `dateLockBefore` DATETIME(3) NULL,

    UNIQUE INDEX `FinancialYear_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DepreciationEntry` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `assetId` VARCHAR(191) NOT NULL,
    `financialYear` VARCHAR(191) NOT NULL,
    `periodMonth` DATETIME(3) NOT NULL,
    `openingValue` DECIMAL(14, 2) NOT NULL,
    `depreciation` DECIMAL(14, 2) NOT NULL,
    `closingValue` DECIMAL(14, 2) NOT NULL,
    `method` ENUM('SLM', 'WDV') NOT NULL,
    `isLocked` BOOLEAN NOT NULL DEFAULT false,

    INDEX `DepreciationEntry_financialYear_idx`(`financialYear`),
    UNIQUE INDEX `DepreciationEntry_assetId_periodMonth_key`(`assetId`, `periodMonth`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `timestamp` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `actorId` VARCHAR(191) NULL,
    `actorName` VARCHAR(191) NULL,
    `action` VARCHAR(191) NOT NULL,
    `entityType` VARCHAR(191) NOT NULL,
    `entityId` VARCHAR(191) NOT NULL,
    `beforeJson` JSON NULL,
    `afterJson` JSON NULL,
    `ip` VARCHAR(191) NULL,
    `userAgent` TEXT NULL,
    `severity` VARCHAR(191) NOT NULL DEFAULT 'INFO',

    INDEX `AuditLog_entityType_entityId_idx`(`entityType`, `entityId`),
    INDEX `AuditLog_actorId_idx`(`actorId`),
    INDEX `AuditLog_timestamp_idx`(`timestamp`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Notification` (
    `id` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `userId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `titleMr` VARCHAR(191) NULL,
    `body` TEXT NULL,
    `bodyMr` TEXT NULL,
    `entityType` VARCHAR(191) NULL,
    `entityId` VARCHAR(191) NULL,
    `readAt` DATETIME(3) NULL,
    `channel` ENUM('IN_APP', 'EMAIL', 'SMS') NOT NULL DEFAULT 'IN_APP',

    INDEX `Notification_userId_readAt_idx`(`userId`, `readAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Setting` (
    `id` VARCHAR(191) NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,
    `organisationId` VARCHAR(191) NULL,
    `key` VARCHAR(191) NOT NULL,
    `value` TEXT NOT NULL,

    UNIQUE INDEX `Setting_organisationId_key_key`(`organisationId`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `NumberSeries` (
    `id` VARCHAR(191) NOT NULL,
    `seriesKey` VARCHAR(191) NOT NULL,
    `organisationId` VARCHAR(191) NULL,
    `prefix` VARCHAR(191) NOT NULL,
    `nextNumber` INTEGER NOT NULL DEFAULT 1,
    `padding` INTEGER NOT NULL DEFAULT 5,

    UNIQUE INDEX `NumberSeries_seriesKey_organisationId_key`(`seriesKey`, `organisationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Organisation` ADD CONSTRAINT `Organisation_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `Organisation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LocationNode` ADD CONSTRAINT `LocationNode_organisationId_fkey` FOREIGN KEY (`organisationId`) REFERENCES `Organisation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LocationNode` ADD CONSTRAINT `LocationNode_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `LocationNode`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_departmentId_fkey` FOREIGN KEY (`departmentId`) REFERENCES `Department`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_organisationId_fkey` FOREIGN KEY (`organisationId`) REFERENCES `Organisation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RolePermission` ADD CONSTRAINT `RolePermission_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RolePermission` ADD CONSTRAINT `RolePermission_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `Permission`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AssetCategory` ADD CONSTRAINT `AssetCategory_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `AssetCategory`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Asset` ADD CONSTRAINT `Asset_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `AssetCategory`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Asset` ADD CONSTRAINT `Asset_organisationId_fkey` FOREIGN KEY (`organisationId`) REFERENCES `Organisation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Asset` ADD CONSTRAINT `Asset_locationId_fkey` FOREIGN KEY (`locationId`) REFERENCES `LocationNode`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Asset` ADD CONSTRAINT `Asset_departmentId_fkey` FOREIGN KEY (`departmentId`) REFERENCES `Department`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Asset` ADD CONSTRAINT `Asset_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `Vendor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Asset` ADD CONSTRAINT `Asset_parentAssetId_fkey` FOREIGN KEY (`parentAssetId`) REFERENCES `Asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AssetAttachment` ADD CONSTRAINT `AssetAttachment_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AssetStatusHistory` ADD CONSTRAINT `AssetStatusHistory_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Assignment` ADD CONSTRAINT `Assignment_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Assignment` ADD CONSTRAINT `Assignment_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `Employee`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Transfer` ADD CONSTRAINT `Transfer_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GatePass` ADD CONSTRAINT `GatePass_transferId_fkey` FOREIGN KEY (`transferId`) REFERENCES `Transfer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceSchedule` ADD CONSTRAINT `MaintenanceSchedule_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceSchedule` ADD CONSTRAINT `MaintenanceSchedule_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `AssetCategory`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_scheduleId_fkey` FOREIGN KEY (`scheduleId`) REFERENCES `MaintenanceSchedule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_vendorId_fkey` FOREIGN KEY (`vendorId`) REFERENCES `Vendor`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrderChecklistItem` ADD CONSTRAINT `WorkOrderChecklistItem_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SparePartConsumption` ADD CONSTRAINT `SparePartConsumption_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SparePartConsumption` ADD CONSTRAINT `SparePartConsumption_sparePartId_fkey` FOREIGN KEY (`sparePartId`) REFERENCES `SparePart`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditCycle` ADD CONSTRAINT `AuditCycle_organisationId_fkey` FOREIGN KEY (`organisationId`) REFERENCES `Organisation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLine` ADD CONSTRAINT `AuditLine_auditCycleId_fkey` FOREIGN KEY (`auditCycleId`) REFERENCES `AuditCycle`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLine` ADD CONSTRAINT `AuditLine_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DisposalItem` ADD CONSTRAINT `DisposalItem_disposalRequestId_fkey` FOREIGN KEY (`disposalRequestId`) REFERENCES `DisposalRequest`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DisposalItem` ADD CONSTRAINT `DisposalItem_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DisposalApproval` ADD CONSTRAINT `DisposalApproval_disposalRequestId_fkey` FOREIGN KEY (`disposalRequestId`) REFERENCES `DisposalRequest`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DisposalRealisation` ADD CONSTRAINT `DisposalRealisation_disposalRequestId_fkey` FOREIGN KEY (`disposalRequestId`) REFERENCES `DisposalRequest`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DepreciationEntry` ADD CONSTRAINT `DepreciationEntry_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
