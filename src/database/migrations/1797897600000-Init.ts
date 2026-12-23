import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Esquema inicial de Gema: usuarios, clientes (con sus documentos), vehículos, alquileres, pagos y facturas.
 * Corre sola al arrancar el backend (DB_MIGRATIONS_RUN=true).
 */
export class Init1797897600000 implements MigrationInterface {
  name = 'Init1797897600000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE \`users\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(100) NOT NULL,
        \`email\` varchar(150) NOT NULL,
        \`passwordHash\` varchar(100) NOT NULL,
        \`role\` enum('ADMIN','EMPLOYEE') NOT NULL DEFAULT 'EMPLOYEE',
        \`active\` tinyint NOT NULL DEFAULT 1,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        UNIQUE INDEX \`IDX_users_email\` (\`email\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await q.query(`
      CREATE TABLE \`customers\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`firstName\` varchar(80) NOT NULL,
        \`lastName\` varchar(80) NOT NULL,
        \`documentType\` enum('CI','PASSPORT','DNI','OTHER') NOT NULL DEFAULT 'CI',
        \`documentNumber\` varchar(30) NOT NULL,
        \`email\` varchar(150) NULL,
        \`phone\` varchar(40) NULL,
        \`address\` varchar(200) NULL,
        \`city\` varchar(80) NULL,
        \`country\` varchar(60) NULL,
        \`birthDate\` date NULL,
        \`licenseNumber\` varchar(40) NULL,
        \`licenseExpiry\` date NULL,
        \`notes\` text NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        UNIQUE INDEX \`IDX_customers_document\` (\`documentType\`, \`documentNumber\`),
        INDEX \`IDX_customers_lastName\` (\`lastName\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await q.query(`
      CREATE TABLE \`customer_documents\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`customerId\` int NOT NULL,
        \`kind\` enum('ID_FRONT','ID_BACK','LICENSE_FRONT','LICENSE_BACK','OTHER') NOT NULL,
        \`storagePath\` varchar(255) NOT NULL,
        \`originalName\` varchar(255) NOT NULL,
        \`mimeType\` varchar(100) NOT NULL,
        \`size\` int NOT NULL,
        \`uploadedById\` int NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        INDEX \`IDX_customer_documents_customer\` (\`customerId\`, \`kind\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await q.query(`
      CREATE TABLE \`vehicles\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`brand\` varchar(60) NOT NULL,
        \`model\` varchar(60) NOT NULL,
        \`year\` smallint NOT NULL,
        \`plate\` varchar(20) NOT NULL,
        \`color\` varchar(30) NULL,
        \`category\` enum('ECONOMY','COMPACT','SEDAN','SUV','PICKUP','VAN') NOT NULL DEFAULT 'ECONOMY',
        \`transmission\` enum('MANUAL','AUTOMATIC') NOT NULL DEFAULT 'MANUAL',
        \`fuel\` enum('GASOLINE','DIESEL','HYBRID','ELECTRIC') NOT NULL DEFAULT 'GASOLINE',
        \`seats\` tinyint NOT NULL DEFAULT 5,
        \`mileage\` int NOT NULL DEFAULT 0,
        \`dailyRate\` decimal(10,2) NOT NULL,
        \`status\` enum('AVAILABLE','MAINTENANCE','INACTIVE') NOT NULL DEFAULT 'AVAILABLE',
        \`notes\` text NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        UNIQUE INDEX \`IDX_vehicles_plate\` (\`plate\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await q.query(`
      CREATE TABLE \`rentals\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`customerId\` int NOT NULL,
        \`vehicleId\` int NOT NULL,
        \`createdById\` int NULL,
        \`startAt\` datetime NOT NULL,
        \`endAt\` datetime NOT NULL,
        \`pickupLocation\` varchar(120) NULL,
        \`returnLocation\` varchar(120) NULL,
        \`status\` enum('RESERVED','ACTIVE','COMPLETED','CANCELLED') NOT NULL DEFAULT 'RESERVED',
        \`currency\` char(3) NOT NULL,
        \`days\` int NOT NULL,
        \`dailyRate\` decimal(10,2) NOT NULL,
        \`baseAmount\` decimal(10,2) NOT NULL,
        \`extras\` json NOT NULL,
        \`extrasAmount\` decimal(10,2) NOT NULL,
        \`discount\` decimal(10,2) NOT NULL DEFAULT '0.00',
        \`total\` decimal(10,2) NOT NULL,
        \`deposit\` decimal(10,2) NOT NULL DEFAULT '0.00',
        \`mileageOut\` int NULL,
        \`mileageIn\` int NULL,
        \`fuelOut\` varchar(20) NULL,
        \`fuelIn\` varchar(20) NULL,
        \`deliveredAt\` datetime NULL,
        \`returnedAt\` datetime NULL,
        \`cancelledAt\` datetime NULL,
        \`cancelReason\` varchar(255) NULL,
        \`notes\` text NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        INDEX \`IDX_rentals_vehicle_dates\` (\`vehicleId\`, \`startAt\`, \`endAt\`),
        INDEX \`IDX_rentals_status\` (\`status\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await q.query(`
      CREATE TABLE \`payments\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`rentalId\` int NOT NULL,
        \`type\` enum('PAYMENT','REFUND','DEPOSIT','DEPOSIT_REFUND') NOT NULL DEFAULT 'PAYMENT',
        \`method\` enum('CASH','CARD','TRANSFER','OTHER') NOT NULL DEFAULT 'CASH',
        \`amount\` decimal(10,2) NOT NULL,
        \`paidAt\` datetime NOT NULL,
        \`reference\` varchar(100) NULL,
        \`notes\` varchar(255) NULL,
        \`createdById\` int NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        INDEX \`IDX_payments_paidAt\` (\`paidAt\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    await q.query(`
      CREATE TABLE \`invoices\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`number\` int NOT NULL,
        \`rentalId\` int NOT NULL,
        \`customerName\` varchar(170) NOT NULL,
        \`customerDocument\` varchar(50) NOT NULL,
        \`customerAddress\` varchar(255) NULL,
        \`issuedAt\` datetime NOT NULL,
        \`currency\` char(3) NOT NULL,
        \`lines\` json NOT NULL,
        \`subtotal\` decimal(10,2) NOT NULL,
        \`taxRate\` decimal(5,2) NOT NULL,
        \`taxAmount\` decimal(10,2) NOT NULL,
        \`total\` decimal(10,2) NOT NULL,
        \`status\` enum('ISSUED','VOID') NOT NULL DEFAULT 'ISSUED',
        \`voidedAt\` datetime NULL,
        \`voidReason\` varchar(255) NULL,
        \`createdById\` int NULL,
        \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        UNIQUE INDEX \`IDX_invoices_number\` (\`number\`),
        INDEX \`IDX_invoices_issuedAt\` (\`issuedAt\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

    const fk = (table: string, name: string, column: string, ref: string, onDelete: string) =>
      q.query(
        `ALTER TABLE \`${table}\` ADD CONSTRAINT \`${name}\` FOREIGN KEY (\`${column}\`) REFERENCES \`${ref}\`(\`id\`) ON DELETE ${onDelete} ON UPDATE NO ACTION`,
      );
    await fk('customer_documents', 'FK_customer_documents_customer', 'customerId', 'customers', 'CASCADE');
    await fk('customer_documents', 'FK_customer_documents_uploadedBy', 'uploadedById', 'users', 'SET NULL');
    await fk('rentals', 'FK_rentals_customer', 'customerId', 'customers', 'RESTRICT');
    await fk('rentals', 'FK_rentals_vehicle', 'vehicleId', 'vehicles', 'RESTRICT');
    await fk('rentals', 'FK_rentals_createdBy', 'createdById', 'users', 'SET NULL');
    await fk('payments', 'FK_payments_rental', 'rentalId', 'rentals', 'CASCADE');
    await fk('payments', 'FK_payments_createdBy', 'createdById', 'users', 'SET NULL');
    await fk('invoices', 'FK_invoices_rental', 'rentalId', 'rentals', 'RESTRICT');
    await fk('invoices', 'FK_invoices_createdBy', 'createdById', 'users', 'SET NULL');
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const t of ['invoices', 'payments', 'rentals', 'vehicles', 'customer_documents', 'customers', 'users']) {
      await q.query(`DROP TABLE \`${t}\``);
    }
  }
}
