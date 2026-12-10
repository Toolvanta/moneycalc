// Tariff data lives in the one dated data file, lib/data/rates.ts. This module re-exports it for the electricity tool.
export {
  DISCOS,
  ELECTRICITY_TARIFFS,
  verifiedTariffs,
  type CompanyTariff,
  type ConsumerTariff,
  type SurchargeKind,
  type SurchargeLine,
  type TariffMethod,
  type TariffSlab,
} from "../data/rates.ts";
