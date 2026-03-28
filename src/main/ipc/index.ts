import { registerApartmentHandlers } from './apartments';
import { registerTariffHandlers } from './tariffs';
import { registerPaymentHandlers } from './payments';
import { registerDashboardHandlers } from './dashboard';
import { registerCleanerHandlers } from './cleaner';
import { registerAuditHandlers } from './audit';
import { registerDataHandlers } from './data';

export function registerAllHandlers() {
  registerApartmentHandlers();
  registerTariffHandlers();
  registerPaymentHandlers();
  registerDashboardHandlers();
  registerCleanerHandlers();
  registerAuditHandlers();
  registerDataHandlers();
}
