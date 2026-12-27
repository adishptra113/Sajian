-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: pemesanan_catering
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `detail_paket`
--

DROP TABLE IF EXISTS `detail_paket`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `detail_paket` (
  `id_detail_paket` varchar(10) NOT NULL,
  `id_paket` varchar(10) NOT NULL,
  `id_menu` varchar(10) NOT NULL,
  `jumlah` int(11) NOT NULL,
  PRIMARY KEY (`id_detail_paket`),
  KEY `id_paket` (`id_paket`),
  KEY `id_menu` (`id_menu`),
  CONSTRAINT `detail_paket_ibfk_1` FOREIGN KEY (`id_paket`) REFERENCES `paket` (`id_paket`),
  CONSTRAINT `detail_paket_ibfk_2` FOREIGN KEY (`id_menu`) REFERENCES `menu` (`id_menu`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `detail_paket`
--

LOCK TABLES `detail_paket` WRITE;
/*!40000 ALTER TABLE `detail_paket` DISABLE KEYS */;
/*!40000 ALTER TABLE `detail_paket` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `detail_pesanan`
--

DROP TABLE IF EXISTS `detail_pesanan`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `detail_pesanan` (
  `id_detail_pesanan` varchar(10) NOT NULL,
  `id_pesanan` varchar(10) NOT NULL,
  `id_paket` varchar(10) NOT NULL,
  `jumlah` int(11) NOT NULL,
  `harga_satuan` decimal(12,0) NOT NULL,
  `subtotal` decimal(12,0) NOT NULL,
  PRIMARY KEY (`id_detail_pesanan`),
  KEY `id_pesanan` (`id_pesanan`),
  KEY `id_paket` (`id_paket`),
  CONSTRAINT `detail_pesanan_ibfk_1` FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`),
  CONSTRAINT `detail_pesanan_ibfk_2` FOREIGN KEY (`id_paket`) REFERENCES `paket` (`id_paket`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `detail_pesanan`
--

LOCK TABLES `detail_pesanan` WRITE;
/*!40000 ALTER TABLE `detail_pesanan` DISABLE KEYS */;
INSERT INTO `detail_pesanan` VALUES ('DP001','P001','PK001',20,30000,600000),('DP002','P002','PK002',30,45000,1350000),('DP003','P003','PK001',25,30000,750000),('DP004','P004','PK002',40,45000,1800000),('DP005','P005','PK001',20,30000,600000);
/*!40000 ALTER TABLE `detail_pesanan` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `menu`
--

DROP TABLE IF EXISTS `menu`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `menu` (
  `id_menu` varchar(10) NOT NULL,
  `nama_menu` varchar(50) NOT NULL,
  `harga` decimal(12,0) NOT NULL,
  `kategori` varchar(20) DEFAULT NULL,
  `status` varchar(15) NOT NULL,
  PRIMARY KEY (`id_menu`),
  CONSTRAINT `ck_menu_status` CHECK (`status` in ('Tersedia','Tidak Tersedia'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `menu`
--

LOCK TABLES `menu` WRITE;
/*!40000 ALTER TABLE `menu` DISABLE KEYS */;
/*!40000 ALTER TABLE `menu` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `paket`
--

DROP TABLE IF EXISTS `paket`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `paket` (
  `id_paket` varchar(10) NOT NULL,
  `nama_paket` varchar(30) NOT NULL,
  `harga` decimal(12,0) NOT NULL,
  `minimal_pesanan` int(11) NOT NULL,
  `deskripsi` text DEFAULT NULL,
  PRIMARY KEY (`id_paket`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `paket`
--

LOCK TABLES `paket` WRITE;
/*!40000 ALTER TABLE `paket` DISABLE KEYS */;
INSERT INTO `paket` VALUES ('PK001','Paket A',30000,20,'Nasi box ayam dan es teh'),('PK002','Paket B',45000,30,'Nasi box lengkap, snack, dan minuman');
/*!40000 ALTER TABLE `paket` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pelanggan`
--

DROP TABLE IF EXISTS `pelanggan`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pelanggan` (
  `id_pelanggan` varchar(10) NOT NULL,
  `id_pengguna` varchar(10) NOT NULL,
  `alamat` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`id_pelanggan`),
  UNIQUE KEY `id_pengguna` (`id_pengguna`),
  CONSTRAINT `pelanggan_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id_pengguna`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pelanggan`
--

LOCK TABLES `pelanggan` WRITE;
/*!40000 ALTER TABLE `pelanggan` DISABLE KEYS */;
INSERT INTO `pelanggan` VALUES ('C001','U001','Jl. Ringroad Selatan No. 12, Tamanan, Banguntapan, Bantul'),('C002','U002','Jl. Tamanan Raya No. 25, Tamanan, Banguntapan, Bantul'),('C003','U003','Jl. Ringroad Selatan Gg. Melati No. 8, Tamanan, Banguntapan, Bantul');
/*!40000 ALTER TABLE `pelanggan` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pembayaran`
--

DROP TABLE IF EXISTS `pembayaran`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pembayaran` (
  `id_pembayaran` varchar(10) NOT NULL,
  `id_pesanan` varchar(10) NOT NULL,
  `tanggal_pembayaran` date NOT NULL,
  `jumlah_bayar` decimal(12,0) NOT NULL,
  `jenis_pembayaran` varchar(15) NOT NULL,
  `metode_pembayaran` varchar(15) NOT NULL,
  `status_pembayaran` varchar(15) NOT NULL,
  PRIMARY KEY (`id_pembayaran`),
  KEY `id_pesanan` (`id_pesanan`),
  CONSTRAINT `pembayaran_ibfk_1` FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`),
  CONSTRAINT `ck_pembayaran_jenis` CHECK (`jenis_pembayaran` in ('DP','Pelunasan')),
  CONSTRAINT `ck_pembayaran_metode` CHECK (`metode_pembayaran` in ('Cash','Transfer','QRIS')),
  CONSTRAINT `ck_pembayaran_status` CHECK (`status_pembayaran` in ('Menunggu','Dibayar','Lunas'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pembayaran`
--

LOCK TABLES `pembayaran` WRITE;
/*!40000 ALTER TABLE `pembayaran` DISABLE KEYS */;
/*!40000 ALTER TABLE `pembayaran` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pengguna`
--

DROP TABLE IF EXISTS `pengguna`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pengguna` (
  `id_pengguna` varchar(10) NOT NULL,
  `nama` varchar(50) NOT NULL,
  `email` varchar(50) NOT NULL,
  `kata_sandi` varchar(255) NOT NULL,
  `no_hp` varchar(15) NOT NULL,
  `peran` varchar(15) NOT NULL,
  PRIMARY KEY (`id_pengguna`),
  UNIQUE KEY `email` (`email`),
  CONSTRAINT `ck_pengguna_peran` CHECK (`peran` in ('Pelanggan','Admin','Staf'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pengguna`
--

LOCK TABLES `pengguna` WRITE;
/*!40000 ALTER TABLE `pengguna` DISABLE KEYS */;
INSERT INTO `pengguna` VALUES ('U001','Adi Saputra','adi@gmail.com','sandi1','081234567890','Pelanggan'),('U002','Rasya Raikhandy Zulfan','rasya@gmail.com','sandi2','081298765432','Pelanggan'),('U003','Muhamad Rosyhan Anwar','rosyhan@gmail.com','sandi3','081311122233','Pelanggan');
/*!40000 ALTER TABLE `pengguna` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pengiriman`
--

DROP TABLE IF EXISTS `pengiriman`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pengiriman` (
  `id_pengiriman` varchar(10) NOT NULL,
  `id_pesanan` varchar(10) NOT NULL,
  `id_pengguna` varchar(10) NOT NULL,
  `tanggal_pengiriman` date DEFAULT NULL,
  `status_pengiriman` varchar(20) NOT NULL,
  `catatan` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`id_pengiriman`),
  UNIQUE KEY `id_pesanan` (`id_pesanan`),
  KEY `id_pengguna` (`id_pengguna`),
  CONSTRAINT `pengiriman_ibfk_1` FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`),
  CONSTRAINT `pengiriman_ibfk_2` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id_pengguna`),
  CONSTRAINT `ck_pengiriman_status` CHECK (`status_pengiriman` in ('Belum Dikirim','Dalam Perjalanan','Sudah Diterima'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pengiriman`
--

LOCK TABLES `pengiriman` WRITE;
/*!40000 ALTER TABLE `pengiriman` DISABLE KEYS */;
/*!40000 ALTER TABLE `pengiriman` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pesanan`
--

DROP TABLE IF EXISTS `pesanan`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pesanan` (
  `id_pesanan` varchar(10) NOT NULL,
  `id_pelanggan` varchar(10) NOT NULL,
  `tanggal_pesan` date NOT NULL,
  `tanggal_acara` date NOT NULL,
  `nama_acara` varchar(50) DEFAULT NULL,
  `alamat_pengiriman` varchar(100) NOT NULL,
  `total_biaya` decimal(12,0) NOT NULL,
  `status_pesanan` varchar(25) NOT NULL,
  PRIMARY KEY (`id_pesanan`),
  KEY `id_pelanggan` (`id_pelanggan`),
  KEY `idx_status` (`status_pesanan`),
  CONSTRAINT `pesanan_ibfk_1` FOREIGN KEY (`id_pelanggan`) REFERENCES `pelanggan` (`id_pelanggan`),
  CONSTRAINT `ck_pesanan_status` CHECK (`status_pesanan` in ('Menunggu Konfirmasi','Menunggu DP','Dikonfirmasi','Diproses','Siap Dikirim','Dikirim','Selesai','Dibatalkan'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pesanan`
--

LOCK TABLES `pesanan` WRITE;
/*!40000 ALTER TABLE `pesanan` DISABLE KEYS */;
INSERT INTO `pesanan` VALUES ('P001','C001','2026-11-01','2026-11-20','Syukuran','Jl. Ringroad Selatan No. 12, Tamanan, Banguntapan, Bantul',600000,'Dikonfirmasi'),('P002','C002','2026-11-02','2026-11-22','Arisan','Jl. Tamanan Raya No. 25, Tamanan, Banguntapan, Bantul',1350000,'Selesai'),('P003','C003','2026-11-03','2026-11-25','Rapat Kantor','Jl. Ringroad Selatan Gg. Melati No. 8, Tamanan, Banguntapan, Bantul',750000,'Diproses'),('P004','C001','2026-11-05','2026-12-01','Pernikahan','Jl. Ringroad Selatan No. 12, Tamanan, Banguntapan, Bantul',1800000,'Dikonfirmasi'),('P005','C002','2026-11-06','2026-12-05','Ulang Tahun','Jl. Tamanan Raya No. 25, Tamanan, Banguntapan, Bantul',600000,'Dibatalkan');
/*!40000 ALTER TABLE `pesanan` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `riwayat_status`
--

DROP TABLE IF EXISTS `riwayat_status`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `riwayat_status` (
  `id_riwayat` varchar(10) NOT NULL,
  `id_pesanan` varchar(10) NOT NULL,
  `diubah_oleh` varchar(10) NOT NULL,
  `status` varchar(25) NOT NULL,
  `waktu_perubahan` datetime NOT NULL,
  PRIMARY KEY (`id_riwayat`),
  KEY `id_pesanan` (`id_pesanan`),
  KEY `diubah_oleh` (`diubah_oleh`),
  CONSTRAINT `riwayat_status_ibfk_1` FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan` (`id_pesanan`),
  CONSTRAINT `riwayat_status_ibfk_2` FOREIGN KEY (`diubah_oleh`) REFERENCES `pengguna` (`id_pengguna`),
  CONSTRAINT `ck_riwayat_status` CHECK (`status` in ('Menunggu Konfirmasi','Menunggu DP','Dikonfirmasi','Diproses','Siap Dikirim','Dikirim','Selesai','Dibatalkan'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `riwayat_status`
--

LOCK TABLES `riwayat_status` WRITE;
/*!40000 ALTER TABLE `riwayat_status` DISABLE KEYS */;
/*!40000 ALTER TABLE `riwayat_status` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary table structure for view `v_rincian_pesanan`
--

DROP TABLE IF EXISTS `v_rincian_pesanan`;
/*!50001 DROP VIEW IF EXISTS `v_rincian_pesanan`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8;
/*!50001 CREATE VIEW `v_rincian_pesanan` AS SELECT
 1 AS `id_pesanan`,
  1 AS `nama_pelanggan`,
  1 AS `nama_acara`,
  1 AS `nama_paket`,
  1 AS `jumlah`,
  1 AS `subtotal`,
  1 AS `status_pesanan` */;
SET character_set_client = @saved_cs_client;

--
-- Final view structure for view `v_rincian_pesanan`
--

/*!50001 DROP VIEW IF EXISTS `v_rincian_pesanan`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_rincian_pesanan` AS select `ps`.`id_pesanan` AS `id_pesanan`,`pg`.`nama` AS `nama_pelanggan`,`ps`.`nama_acara` AS `nama_acara`,`pk`.`nama_paket` AS `nama_paket`,`dp`.`jumlah` AS `jumlah`,`dp`.`subtotal` AS `subtotal`,`ps`.`status_pesanan` AS `status_pesanan` from ((((`pesanan` `ps` join `pelanggan` `pl` on(`pl`.`id_pelanggan` = `ps`.`id_pelanggan`)) join `pengguna` `pg` on(`pg`.`id_pengguna` = `pl`.`id_pengguna`)) join `detail_pesanan` `dp` on(`dp`.`id_pesanan` = `ps`.`id_pesanan`)) join `paket` `pk` on(`pk`.`id_paket` = `dp`.`id_paket`)) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-11 21:51:19
