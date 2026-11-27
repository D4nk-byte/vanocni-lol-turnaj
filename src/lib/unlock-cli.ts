import { unlockAllAdminLockouts } from "./db";

const cleared = unlockAllAdminLockouts();
console.log(
  `Odblokováno záznamů v tabulce zabezpečení přihlášení: ${cleared}.`
);
