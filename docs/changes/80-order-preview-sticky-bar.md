# #80 Show the order preview in the sticky bar of the order ticket

## Why

The amounts of an order (fill amount, fee, cash after) came from the server only when Review order was pressed, so on a phone the cash-after line was not on screen while the quantity was typed (#36).

## Changes

| File                               | Change                                                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `frontend/src/mock-order.tsx`      | While the quantity is valid, the preview is fetched after 400 ms (an older answer is dropped) and shown above Review order: checking, amounts, or the problem (cash, no close) |
| `frontend/src/mock-order.test.tsx` | Tests for the loading, ready, problem and no-close states and for fast typing asking once                                                                                      |

## Notes

Review order is unchanged: it still reads the account and the preview again, makes the request key and opens the confirm dialog. The bar only shows amounts the server returned; nothing is computed in the browser.
