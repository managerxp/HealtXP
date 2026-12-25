// These screens call server endpoints that do not exist yet. Remove a path once its API is built.
export const unbuiltPages = /^\/(indent\/|purchase\/(?!requisition|po-|settings)|inventory\/reports\/|inventory\/stock-verification\/|fulfillment$|prescription-fulfillment$|mar-list$|mar-fulfillment-page$|master\/category-master$|rates-master$)/;
