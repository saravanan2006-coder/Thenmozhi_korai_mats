import { ModuleProvider, Modules } from '@medusajs/framework/utils'
import TkmShippingProviderService from './service'

export default ModuleProvider(Modules.FULFILLMENT, {
  services: [TkmShippingProviderService],
})
