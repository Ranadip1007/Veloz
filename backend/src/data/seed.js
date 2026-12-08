import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { env } from '../config/env.js';
import { connectDB } from '../config/db.js';
import { Dish, Coupon, User } from '../models/index.js';

const img = (id) => `https://images.unsplash.com/photo-${id}?w=600&auto=format&fit=crop&q=80`;

// [name, price, photo, category, veg, calories, protein, spice, meals, moods, flags, rating, description]
// meals: B breakfast, L lunch, S snacks, D dinner. flags: b bestseller, h healthy, n new, s signature
const MENU = [
  ['Burrata & Wild Rocket Pizza', 379, '1593560708920-61dd98c46a4e', 'Signatures', true, 890, 34, 0, 'LSD', 'party comfort', 'bs', 4.9, 'Slow-fermented sourdough, creamy burrata, rocket and olive oil.'],
  ['Salmon Uramaki Royale', 449, '1579871494447-9811cf80d66c', 'Signatures', false, 420, 22, 1, 'LSD', 'party light', 'hs', 4.9, 'Eight hand-rolled pieces with fresh salmon and cream cheese.'],
  ['Midnight Prawn Ramen', 399, '1569718212165-3a8278d5f624', 'Signatures', false, 640, 33, 2, 'LSD', 'comfort spicy', 'ns', 4.8, 'Springy noodles, prawns and a soft egg in a deep broth.'],
  ["Chef's Nigiri Flight", 599, '1617196034796-73dfa7b1fd56', 'Signatures', false, 460, 34, 0, 'LD', 'party light', 'hs', 4.8, "The chef's pick of nigiri, served chilled."],
  ['Jade Garden Dumplings', 269, '1496116218417-1a781b1c416c', 'Signatures', true, 290, 9, 1, 'LSD', 'light comfort', 'hns', 4.7, 'Thin-skinned vegetable dumplings with chilli soy.'],
  ['Noir Chocolate Drip Cake', 549, '1578985545062-69928b1d9587', 'Signatures', true, 1600, 20, 0, 'SD', 'sweet party', 's', 4.9, 'Half-kilo eggless dark chocolate cake with ganache.'],
  ['Ghee Roast Masala Dosa', 129, '1668236543090-82eba5ee5976', 'Breakfast', true, 430, 9, 1, 'BS', 'comfort', 'b', 4.7, 'Crisp dosa with potato masala, sambar and chutneys.'],
  ['Soft Idli Plate', 79, '1589301760014-d929f3979dbc', 'Breakfast', true, 220, 7, 0, 'B', 'light', 'h', 4.6, 'Steamed idlis with coconut chutney and sambar.'],
  ['Idli Vada Sambar', 99, '1630383249896-424e482df921', 'Breakfast', true, 380, 11, 1, 'B', 'comfort', '', 4.5, 'Idli and crispy vada with hot sambar.'],
  ['Honey Banana Pancakes', 149, '1567620905732-2d1ec7ab7445', 'Breakfast', false, 460, 11, 0, 'BS', 'sweet', 'n', 4.4, 'Fluffy pancakes with banana and honey. Contains egg.'],
  ['Avocado Egg Toast', 179, '1525351484163-7529414344d8', 'Breakfast', false, 340, 15, 1, 'BS', 'light', 'h', 4.5, 'Multigrain toast, smashed avocado and a fried egg.'],

  ['Punjabi Samosa (3 pc)', 69, '1601050690597-df0568f70950', 'Snacks', true, 390, 7, 2, 'S', 'comfort spicy', 'b', 4.6, 'Flaky samosas with mint and tamarind chutney.'],
  ['Pav Bhaji Buns', 129, '1606491956689-2ea866880c84', 'Snacks', true, 520, 12, 2, 'SD', 'comfort spicy', '', 4.5, 'Buttered pav with a spicy mashed vegetable bhaji.'],
  ['Masala Maggi Noodles', 89, '1612929633738-8fe44f7ec841', 'Snacks', true, 420, 9, 2, 'BS', 'comfort spicy', 'b', 4.4, 'Street-style masala noodles with peppers.'],
  ['Assorted Momos', 139, '1625220194771-7ebdea0b70b9', 'Snacks', false, 380, 22, 2, 'SD', 'spicy party', 'n', 4.5, 'Steamed and crispy chicken momos with chilli dip.'],
  ['Peri Peri Fries', 99, '1573080496219-bb080dd4f877', 'Snacks', true, 390, 6, 2, 'LSD', 'party spicy', '', 4.3, 'Skin-on fries with peri peri seasoning.'],

  ['Grilled Corn Cheese Sandwich', 119, '1528735602780-2552fd46c7af', 'Sandwiches & Wraps', true, 410, 14, 1, 'BS', 'comfort', 'b', 4.6, 'Triple-layer toastie with corn, cheese and green chutney.'],
  ['Chicken Ham Club', 169, '1553909489-cd47e0907980', 'Sandwiches & Wraps', false, 430, 26, 0, 'BLS', 'light', 'h', 4.4, 'Chicken ham, cheese, lettuce and tomato on brown bread.'],
  ['Tandoori Chicken Wrap', 179, '1626700051175-6818013e1d4f', 'Sandwiches & Wraps', false, 470, 31, 2, 'LSD', 'spicy', 'b', 4.7, 'Charred chicken, slaw and mint mayo in a soft wrap.'],
  ['Double-Seared Smash Burger', 199, '1568901346375-23c9450c58cd', 'Sandwiches & Wraps', false, 690, 34, 1, 'LSD', 'comfort party', '', 4.6, 'Seared chicken patty, cheddar, pickles and house sauce.'],
  ['Garden Crunch Burger', 159, '1520072959219-c595dc870360', 'Sandwiches & Wraps', true, 430, 16, 1, 'LSD', 'light', 'h', 4.3, 'Millet patty, avocado and greens on a wholewheat bun.'],

  ['Royal Hyderabadi Dum Biryani', 249, '1589302168068-964664d93dc0', 'Biryani & Rice', false, 780, 36, 3, 'LD', 'comfort spicy party', 'b', 4.8, 'Long-grain basmati and marinated chicken cooked on dum.'],
  ['Subz Dum Biryani', 199, '1563379091339-03b21ab4a4f8', 'Biryani & Rice', true, 610, 15, 2, 'LD', 'comfort spicy', '', 4.4, 'Seasonal vegetables, saffron and fried onions.'],
  ['Veg Fried Rice', 159, '1603133872878-684f208fb84b', 'Biryani & Rice', true, 520, 11, 1, 'LD', 'comfort', '', 4.3, 'Wok-tossed rice with crunchy vegetables.'],
  ['Prawn Lemon Rice Skillet', 279, '1512058564366-18510be2db19', 'Biryani & Rice', false, 540, 32, 2, 'LD', 'spicy party', 'n', 4.5, 'Spiced prawns and rice with a squeeze of lemon.'],

  ['Everyday Veg Thali', 169, '1546833999-b9f581a1996d', 'Meals', true, 640, 19, 1, 'LD', 'comfort', 'b', 4.5, 'Paratha, two curries, pickle and buttermilk.'],
  ['Smoked Butter Chicken Bowl', 259, '1603894584373-5ac82b2ae398', 'Meals', false, 640, 38, 1, 'LD', 'comfort', 'b', 4.8, 'Tandoori chicken in a silky tomato butter gravy with rice.'],
  ['Paneer Butter Masala Bowl', 219, '1631452180519-c014fe946bc7', 'Meals', true, 590, 22, 1, 'LD', 'comfort', '', 4.6, 'Soft paneer in a mild tomato gravy with rice.'],
  ['Tandoori Paneer Tikka', 199, '1567188040759-fb8a883dc6d8', 'Meals', true, 340, 24, 2, 'SD', 'spicy light party', 'h', 4.6, 'Charred paneer and peppers from the clay oven.'],
  ['Penne Arrabbiata', 189, '1621996346565-e3dbc646d9a9', 'Meals', true, 610, 18, 2, 'LD', 'comfort spicy', '', 4.2, 'Penne in a garlicky chilli tomato sauce.'],

  ['Margherita Verace', 229, '1574071318508-1cdbab80d002', 'Pizza', true, 820, 32, 0, 'LSD', 'comfort party', '', 4.5, 'Tomato, fresh mozzarella and basil.'],
  ['Chicken Pepperoni Pizza', 299, '1628840042765-356cda07504e', 'Pizza', false, 1040, 46, 2, 'LSD', 'party spicy', 'b', 4.6, 'Chicken pepperoni and mozzarella.'],

  ['Emerald Buddha Bowl', 229, '1512621776951-a57141f2eefd', 'Healthy Bowls', true, 420, 17, 0, 'LD', 'light', 'bh', 4.7, 'Chickpeas, avocado, sweet potato and tahini.'],
  ['Grilled Protein Bowl', 269, '1546069901-ba9599a7e63c', 'Healthy Bowls', false, 480, 39, 1, 'LD', 'light', 'bh', 4.8, 'Grilled chicken, egg, corn, greens and beans.'],
  ['Mediterranean Salad', 199, '1540189549336-e6e99c3679fe', 'Healthy Bowls', true, 280, 9, 0, 'LSD', 'light', 'h', 4.4, 'Leaves, olives, feta, walnuts and lemon dressing.'],
  ['Chicken Seekh Skewers', 239, '1599487488170-d11ec9c172f0', 'Healthy Bowls', false, 380, 42, 2, 'SD', 'spicy party light', 'hn', 4.6, 'Charcoal-grilled, high in protein, no cream.'],

  ['Velvet Cappuccino', 109, '1509042239860-f550ce710b93', 'Drinks', true, 120, 6, 0, 'BS', 'comfort', 'b', 4.5, 'Espresso with steamed milk foam.'],
  ['Hot Masala Tea', 49, '1597318181409-cf64d0b5d8a2', 'Drinks', true, 90, 3, 0, 'BS', 'comfort', '', 4.6, 'Freshly brewed tea with whole spices.'],
  ['Iced Filter Coffee', 99, '1461023058943-07fcbe16d735', 'Drinks', true, 130, 4, 0, 'BLS', 'sweet light', '', 4.5, 'Strong decoction poured over ice and milk.'],
  ['Lemon Iced Tea', 89, '1556679343-c7306c1976bc', 'Drinks', true, 110, 0, 0, 'LSD', 'light party', '', 4.3, 'Brewed tea, lime and ice.'],
  ['Cold-Pressed Valencia', 119, '1613478223719-2ab802602423', 'Drinks', true, 140, 2, 0, 'BLS', 'light sweet', 'h', 4.7, 'Just oranges, with no added sugar.'],
  ['Cookie Crumble Shake', 149, '1572490122747-3968b75cc699', 'Drinks', true, 480, 11, 0, 'LSD', 'sweet', '', 4.4, 'Thick chocolate shake with cookie crumble.'],

  ['Molten Fudge Brownie', 129, '1606313564200-e75d5e30476c', 'Desserts', true, 480, 6, 0, 'LSD', 'sweet comfort', 'b', 4.8, 'Dense eggless brownies with warm sauce.'],
  ['Choco Chunk Cookies', 99, '1499636136210-6f4ee915583e', 'Desserts', false, 420, 5, 0, 'SD', 'sweet', 'n', 4.6, 'Gooey cookies with dark chocolate. Contains egg.'],
  ['Butter Croissant', 99, '1555507036-ab1f4038808a', 'Desserts', false, 310, 6, 0, 'BS', 'sweet light', '', 4.3, 'Flaky all-butter croissant. Contains egg.'],
  ['Strawberry Yogurt Pot', 139, '1488477181946-6428a0291777', 'Desserts', true, 180, 11, 0, 'BSD', 'sweet light', 'h', 4.5, 'Yogurt and fresh strawberry, no refined sugar.'],
  ['Blueberry Cheesecake', 169, '1533134242443-d4fd215305ad', 'Desserts', false, 420, 7, 0, 'SD', 'sweet party', '', 4.7, 'Baked cheesecake with blueberry compote. Contains egg.'],
  ['Brown Sugar Boba Tea', 159, '1558857563-b371033873b8', 'Drinks', true, 320, 3, 0, 'LSD', 'sweet party', 'n', 4.6, 'Chewy tapioca pearls, brown sugar syrup and chilled milk tea.'],
  ['Mason Jar Feta Salad', 219, '1505576399279-565b52d4ac71', 'Healthy Bowls', true, 260, 11, 0, 'LD', 'light', 'hn', 4.6, 'Layered greens, quinoa, cherry tomatoes and feta, shaken at your door.'],
  ['Teriyaki Chicken Rice Plate', 249, '1534422298391-e4f8c172dbf9', 'Meals', false, 560, 34, 1, 'LD', 'comfort', 'n', 4.5, 'Glazed teriyaki chicken, steamed rice and pickled cucumber.'],
  ['Chilli Garlic Hakka Noodles', 179, '1585032226651-759b368d7246', 'Meals', true, 560, 13, 3, 'LD', 'spicy comfort', 'n', 4.4, 'Wok-tossed noodles with burnt garlic and red chilli.'],
  ['Chicken Dim Sum Basket', 199, '1563245372-f21724e3856d', 'Snacks', false, 360, 24, 1, 'SD', 'comfort party', 'n', 4.5, 'Six bamboo-steamed chicken dumplings with chilli oil.'],
  ['Cookies & Cream Sundae', 179, '1563805042-7684c019e1cb', 'Desserts', true, 520, 8, 0, 'SD', 'sweet', 'n', 4.6, 'Vanilla gelato, brownie bits, cookie crumble and warm fudge.'],
  ['Rainbow Sprinkle Donuts', 149, '1551024601-bec78aea704b', 'Desserts', false, 640, 9, 0, 'BSD', 'sweet party', 'n', 4.4, 'Three glazed donuts with sprinkles. Contains egg.'],

  ['Spinach Avocado Egg Plate', 189, '1482049016688-2d3e1b311543', 'Breakfast', false, 360, 19, 0, 'BL', 'light', 'hn', 4.5, 'Soft-boiled eggs, avocado and baby spinach with toasted seeds.'],
  ['Blueberry Banana French Toast', 169, '1484723091739-30a097e8f929', 'Breakfast', false, 520, 12, 0, 'BS', 'sweet comfort', 'n', 4.6, 'Brioche French toast stacked with banana, blueberries and icing sugar. Contains egg.'],
  ['Crispy Fried Chicken (4 pc)', 249, '1626082927389-6cd097cdc6ec', 'Snacks', false, 720, 44, 1, 'LSD', 'party comfort', 'b', 4.7, 'Buttermilk-brined chicken, double-dredged and fried golden.'],
  ['Classic Chicken Burger & Fries', 229, '1551782450-a2132b4ba21d', 'Sandwiches & Wraps', false, 820, 36, 1, 'LSD', 'comfort party', 'b', 4.6, 'Grilled chicken patty, lettuce and cheese on a sesame bun, with fries.'],
  ['Smoky Pulled Chicken Burger', 219, '1606755962773-d324e0a13086', 'Sandwiches & Wraps', false, 640, 33, 2, 'LSD', 'comfort spicy', 'n', 4.5, 'Slow-cooked pulled chicken, pickles and spicy mayo on a brioche bun.'],
  ['Grilled Mushroom Burger', 179, '1512152272829-e3139592d56f', 'Sandwiches & Wraps', true, 490, 15, 1, 'LSD', 'comfort', 'n', 4.4, 'Grilled portobello, cheese, lettuce and tomato on a soft bun.'],
  ['Kolkata Chicken Biryani', 239, '1599043513900-ed6fe01d3833', 'Biryani & Rice', false, 720, 34, 2, 'LD', 'comfort party', 'bs', 4.8, 'Fragrant, lightly spiced biryani with chicken, potato and egg, the Kolkata way.'],
  ['Mutton Dum Biryani', 329, '1631515243349-e0cb75fb8d3a', 'Biryani & Rice', false, 820, 38, 2, 'LD', 'comfort party', 's', 4.8, 'Tender mutton on the bone, slow-cooked under dum with basmati.'],
  ['Kadai Paneer Rice Bowl', 209, '1588166524941-3bf61a9c41db', 'Meals', true, 560, 21, 2, 'LD', 'comfort spicy', '', 4.5, 'Paneer tossed in a peppery kadai masala over steamed rice.'],
  ['Chicken Tikka Masala & Naan', 279, '1565557623262-b51c2513a641', 'Meals', false, 760, 40, 2, 'LD', 'comfort spicy', 'b', 4.7, 'Charred chicken tikka in a creamy spiced gravy with garlic naan.'],
  ['Two-Curry Rice Combo', 249, '1585937421612-70a008356fbe', 'Meals', false, 820, 34, 2, 'LD', 'comfort party', '', 4.5, 'A chicken curry and a mixed veg curry with two bowls of rice.'],
  ['Kerala Prawn Curry & Rice', 299, '1559847844-5315695dadae', 'Meals', false, 580, 30, 2, 'LD', 'spicy comfort', 'n', 4.6, 'Prawns in a tangy coconut curry, served with steamed rice.'],
  ['Coconut Fish Curry', 319, '1574484284002-952d92456975', 'Meals', false, 520, 36, 1, 'LD', 'comfort light', 'hn', 4.7, 'Pan-seared fish fillets in a turmeric coconut curry with lemon.'],
  ['Mixed Grill Platter', 449, '1555939594-58d7cb561ad1', 'Signatures', false, 980, 68, 2, 'LD', 'party', 's', 4.8, 'Kebabs, grilled chicken, roast potatoes and charred veg with three dips. Serves two.'],
  ['BBQ Chicken Pizza', 319, '1565299624946-b28f40a0ae38', 'Pizza', false, 990, 48, 1, 'LSD', 'party comfort', 'n', 4.6, 'Smoky BBQ chicken, red onion, mozzarella and fresh coriander.'],
  ['Watermelon Feta Salad', 199, '1505253716362-afaea1d3d1af', 'Healthy Bowls', true, 230, 8, 0, 'LS', 'light', 'hn', 4.5, 'Watermelon, blueberries, feta and greens with a lime dressing.'],
  ['Rainbow Quinoa Plate', 229, '1547592180-85f173990554', 'Healthy Bowls', true, 390, 14, 0, 'LD', 'light', 'h', 4.6, 'Quinoa, green beans, roasted carrots and cherry tomatoes with pesto.'],
  ['Herb Roast Chicken & Kale', 289, '1610057099443-fde8c4d50f91', 'Healthy Bowls', false, 440, 45, 0, 'LD', 'light', 'hn', 4.7, 'Roast chicken thighs on warm kale with pomegranate. High protein.'],
  ['Strawberry Cream Cupcakes (2 pc)', 129, '1563729784474-d77dbb933a9e', 'Desserts', true, 380, 4, 0, 'SD', 'sweet party', 'n', 4.5, 'Eggless vanilla cupcakes with strawberry cream frosting.'],

  ['Peppercorn Tenderloin Steak', 649, '1600891964092-4316c288032e', 'Signatures', false, 720, 52, 1, 'LD', 'party comfort', 's', 4.7, 'Seared tenderloin with peppercorn sauce, mash and greens.'],
  ['Sticky BBQ Pork Ribs', 579, '1544025162-d76694265947', 'Signatures', false, 940, 48, 1, 'LD', 'party comfort', 's', 4.7, 'Slow-smoked ribs glazed in a sticky house barbecue sauce.'],
  ['Dragon Roll Sushi', 499, '1611599537845-1c7aca0091c0', 'Signatures', false, 480, 20, 1, 'LSD', 'party light', 's', 4.7, 'Prawn tempura roll topped with avocado and eel sauce.'],
  ['Tonkotsu Chicken Ramen', 379, '1557872943-16a5ac26437e', 'Signatures', false, 690, 36, 1, 'LD', 'comfort', 's', 4.6, 'Creamy chicken broth, noodles, soft egg and spring onion.'],
  ['Truffle Mushroom Linguine', 399, '1473093295043-cdd812d0e601', 'Signatures', true, 680, 18, 0, 'LD', 'comfort', 's', 4.6, 'Linguine in a light truffle cream with wild mushrooms.'],
  ['Berry Mascarpone Tart', 289, '1565958011703-44f9829ba187', 'Signatures', true, 520, 8, 0, 'SD', 'sweet party', 's', 4.7, 'Buttery tart shell, vanilla mascarpone cream and fresh berries. Eggless.'],

  ['Classic Buttermilk Pancakes', 139, '1528207776546-365bb710ee93', 'Breakfast', false, 480, 12, 0, 'BS', 'sweet comfort', '', 4.5, 'A tall stack with butter and maple syrup. Contains egg.'],
  ['Belgian Waffles & Berries', 169, '1562376552-0d160a2f238d', 'Breakfast', false, 520, 10, 0, 'BS', 'sweet', '', 4.5, 'Crisp waffles with fresh berries and cream. Contains egg.'],
  ['Eggs Benedict', 219, '1608039829572-78524f79c4c7', 'Breakfast', false, 540, 24, 0, 'BL', 'comfort', '', 4.6, 'Poached eggs and chicken ham on muffins with hollandaise.'],
  ['Masala Cheese Omelette', 119, '1510693206972-df098062cb71', 'Breakfast', false, 330, 20, 1, 'B', 'comfort spicy', 'b', 4.5, 'Three-egg omelette with onion, chilli and cheese, with toast.'],
  ['Berry Granola Yogurt Bowl', 159, '1517673132405-a56a62b18caf', 'Breakfast', true, 310, 12, 0, 'B', 'light sweet', 'h', 4.5, 'Thick yogurt, house granola, berries and honey.'],

  ['Buffalo Chicken Wings', 229, '1608039755401-742074f0548d', 'Snacks', false, 560, 38, 2, 'SD', 'party spicy', 'b', 4.6, 'Crispy wings tossed in hot buffalo sauce with a cool dip.'],
  ['Loaded Cheese Nachos', 179, '1513456852971-30c0b8199d4d', 'Snacks', true, 610, 15, 2, 'SD', 'party spicy', '', 4.4, 'Corn chips with cheese sauce, salsa, jalapeños and beans.'],
  ['Veg Spring Rolls', 129, '1541592106381-b31e9677c0e5', 'Snacks', true, 340, 6, 1, 'SD', 'party', '', 4.3, 'Crisp rolls stuffed with cabbage and carrot, with sweet chilli.'],
  ['Chicken Nuggets (8 pc)', 159, '1562967916-eb82221dfb92', 'Snacks', false, 450, 26, 0, 'LSD', 'comfort party', '', 4.4, 'Golden crumbed chicken bites with a choice of dip.'],
  ['Samosa Chaat', 99, '1601050690117-94f5f6fa8bd7', 'Snacks', true, 430, 9, 2, 'S', 'spicy comfort', '', 4.5, 'Crushed samosa with chole, yogurt, chutneys and sev.'],

  ['Classic Club Sandwich', 189, '1528736235302-52922df5c122', 'Sandwiches & Wraps', false, 520, 28, 0, 'BLS', 'comfort', '', 4.5, 'Triple-decker with chicken, egg, lettuce and tomato.'],
  ['Italian Chicken Sub', 209, '1509722747041-616f39b57569', 'Sandwiches & Wraps', false, 560, 30, 1, 'LS', 'comfort', '', 4.4, 'A toasted sub with chicken salami, cheese and peppers.'],
  ['Paneer Tikka Wrap', 159, '1600555379765-f82335a7b1b0', 'Sandwiches & Wraps', true, 460, 20, 2, 'LSD', 'spicy', '', 4.5, 'Smoky paneer tikka, onions and mint chutney in a wrap.'],
  ['Veg Cheese Toastie', 109, '1567234669003-dce7a7a88821', 'Sandwiches & Wraps', true, 380, 13, 0, 'BS', 'comfort', '', 4.3, 'Toasted bread with cheese, tomato, cucumber and onion.'],

  ['Lucknowi Chicken Biryani', 259, '1563379926898-05f4575a45d8', 'Biryani & Rice', false, 740, 35, 1, 'LD', 'comfort party', '', 4.6, 'Delicately spiced awadhi biryani with tender chicken.'],
  ['Egg Dum Biryani', 189, '1642821373181-696a54913e93', 'Biryani & Rice', false, 620, 22, 2, 'LD', 'comfort spicy', '', 4.4, 'Masala-coated boiled eggs layered with spiced basmati.'],
  ['Prawn Dum Biryani', 319, '1633945274405-b6c8069047b0', 'Biryani & Rice', false, 680, 32, 2, 'LD', 'spicy party', '', 4.6, 'Juicy prawns slow-cooked with saffron rice.'],
  ['Paneer Tikka Biryani', 229, '1701579231305-d84d8af9a3fd', 'Biryani & Rice', true, 650, 21, 2, 'LD', 'comfort spicy', '', 4.5, 'Charred paneer tikka layered with fragrant basmati.'],
  ['Chicken Fried Rice', 189, '1617093727343-374698b1b08d', 'Biryani & Rice', false, 580, 26, 1, 'LD', 'comfort', 'b', 4.4, 'Wok-tossed rice with chicken, egg and spring onion.'],
  ['Schezwan Egg Fried Rice', 169, '1516684732162-798a0062be99', 'Biryani & Rice', false, 560, 18, 3, 'LD', 'spicy', '', 4.3, 'Fiery schezwan rice with scrambled egg and vegetables.'],

  ['Farmhouse Veggie Pizza', 259, '1513104890138-7c749659a591', 'Pizza', true, 860, 30, 0, 'LSD', 'comfort party', 'b', 4.5, 'Onion, capsicum, tomato and mushroom on mozzarella.'],
  ['Four Cheese Pizza', 299, '1571407970349-bc81e7e96d47', 'Pizza', true, 980, 42, 0, 'LSD', 'comfort party', '', 4.6, 'Mozzarella, cheddar, parmesan and blue cheese.'],
  ['Tandoori Paneer Pizza', 279, '1594007654729-407eedc4be65', 'Pizza', true, 900, 36, 2, 'LSD', 'spicy party', '', 4.5, 'Tandoori paneer, onion and peppers with mint mayo.'],
  ['Peri Peri Chicken Pizza', 319, '1604382354936-07c5d9983bd3', 'Pizza', false, 1010, 47, 2, 'LSD', 'spicy party', '', 4.5, 'Peri peri chicken, red onion and jalapeños.'],
  ['Wild Mushroom Pizza', 279, '1593504049359-74330189a345', 'Pizza', true, 840, 31, 0, 'LSD', 'comfort', '', 4.4, 'Roasted mushrooms, garlic and thyme on a white base.'],
  ['Spicy Chicken Sausage Pizza', 309, '1590947132387-155cc02f3212', 'Pizza', false, 1030, 45, 2, 'LSD', 'spicy party', '', 4.4, 'Chicken sausage, chilli flakes and mozzarella.'],
  ['Pesto Garden Pizza', 269, '1588315029754-2dd089d39a1a', 'Pizza', true, 830, 29, 0, 'LSD', 'light', '', 4.4, 'Basil pesto, zucchini, cherry tomatoes and olives.'],
  ['Chicken Tikka Pizza', 319, '1601924582970-9238bcb495d9', 'Pizza', false, 1000, 49, 2, 'LSD', 'spicy party', '', 4.5, 'Chicken tikka, onion and coriander on a spiced base.'],
  ['Mexican Green Wave Pizza', 269, '1595854341625-f33ee10dbf94', 'Pizza', true, 850, 30, 2, 'LSD', 'spicy party', '', 4.3, 'Jalapeños, capsicum, onion and Mexican herbs.'],

  ['Salmon Poke Bowl', 349, '1511690656952-34342bb7c2f2', 'Healthy Bowls', false, 470, 32, 1, 'LD', 'light', 'h', 4.6, 'Salmon, sushi rice, edamame, cucumber and sesame.'],
  ['Tofu Teriyaki Bowl', 239, '1547496502-affa22d38842', 'Healthy Bowls', true, 430, 21, 1, 'LD', 'light', 'h', 4.4, 'Glazed tofu, brown rice and stir-fried greens.'],
  ['Greek Chicken Salad', 249, '1607532941433-304659e8198a', 'Healthy Bowls', false, 340, 34, 0, 'LD', 'light', 'h', 4.5, 'Grilled chicken, cucumber, olives, feta and oregano.'],
  ['Falafel Hummus Bowl', 229, '1623428187969-5da2dcea5ebf', 'Healthy Bowls', true, 450, 16, 1, 'LD', 'light', 'h', 4.5, 'Baked falafel, hummus, pickled onion and greens.'],

  ['Alphonso Mango Smoothie', 139, '1553530666-ba11a7da3888', 'Drinks', true, 260, 6, 0, 'BLS', 'sweet', '', 4.6, 'Alphonso mango blended with yogurt.'],
  ['Virgin Mint Mojito', 109, '1551024709-8f23befc6f87', 'Drinks', true, 120, 0, 0, 'LSD', 'light party', '', 4.4, 'Lime, fresh mint and soda over crushed ice.'],
  ['Berry Blast Smoothie', 149, '1541658016709-82535e94bc69', 'Drinks', true, 230, 5, 0, 'BLS', 'sweet light', 'h', 4.5, 'Strawberry, blueberry and banana, no added sugar.'],
  ['Slow Cold Brew', 129, '1559496417-e7f25cb247f3', 'Drinks', true, 15, 0, 0, 'BLS', 'light', '', 4.5, 'Coffee steeped for 18 hours, served over ice.'],
  ['Fresh Lime Soda', 69, '1621263764928-df1444c5e859', 'Drinks', true, 80, 0, 0, 'LSD', 'light', '', 4.4, 'Sweet or salted, with fresh lime and soda.'],

  ['Classic Tiramisu', 199, '1571877227200-a0d98ea607e9', 'Desserts', false, 450, 7, 0, 'SD', 'sweet party', '', 4.7, 'Coffee-soaked sponge with mascarpone cream. Contains egg.'],
  ['Gulab Jamun (4 pc)', 89, '1587314168485-3236d6710814', 'Desserts', true, 420, 5, 0, 'LSD', 'sweet comfort', '', 4.6, 'Soft milk dumplings soaked in cardamom syrup.'],
  ['Red Velvet Pastry', 139, '1464349095431-e9a21285b5f3', 'Desserts', true, 380, 4, 0, 'SD', 'sweet party', '', 4.5, 'Eggless red velvet sponge with cream cheese frosting.'],
  ['Vanilla Bean Gelato', 119, '1497034825429-c343d7c6a68f', 'Desserts', true, 260, 5, 0, 'LSD', 'sweet light', '', 4.5, 'Two scoops of slow-churned vanilla bean gelato.'],
];

const COUPONS = [
  { code: 'WELCOME50', title: '50% off your first order', description: 'Up to ₹100 off. Minimum ₹149.', percent: 50, maxDiscount: 100, minSubtotal: 149, firstOrderOnly: true },
  { code: 'VELOZ75', title: 'Flat ₹75 off', description: 'On orders above ₹399.', flat: 75, minSubtotal: 399 },
  { code: 'FEAST20', title: '20% off big feasts', description: 'Up to ₹200 off above ₹799.', percent: 20, maxDiscount: 200, minSubtotal: 799 },
];

const toDoc = ([name, price, photo, category, isVeg, calories, protein, spice, meals, moods, flags, rating, description], i) => ({
  name, price, image: img(photo), category, isVeg, calories, protein, spice, description, rating,
  ratingCount: 40 + ((i * 53) % 400),
  meals: meals.split(''),
  moods: moods.split(' '),
  bestseller: flags.includes('b'),
  isHealthy: flags.includes('h'),
  isNewLaunch: flags.includes('n'),
  isSignature: flags.includes('s'),
  position: i,
  removed: false, // npm run seed brings back dishes removed in the dashboard
});

/**
 * Matches dishes by name so their ids survive, keeping carts, favourites and order links valid.
 * reset: true rewrites every dish from this file; otherwise only missing dishes are added.
 */
async function syncMenu(reset) {
  const docs = MENU.map(toDoc);
  await Dish.bulkWrite(docs.map((d) => ({
    updateOne: { filter: { name: d.name }, update: reset ? { $set: d } : { $setOnInsert: d }, upsert: true },
  })));
  await Coupon.bulkWrite(COUPONS.map((c) => ({
    updateOne: { filter: { code: c.code }, update: reset ? { $set: c } : { $setOnInsert: c }, upsert: true },
  })));
  if (reset) {
    await Dish.deleteMany({ name: mongoose.trusted({ $nin: docs.map((d) => d.name) }) });
    await Coupon.deleteMany({ code: mongoose.trusted({ $nin: COUPONS.map((c) => c.code) }) });
  }
}

export async function seedCatalog() {
  await syncMenu(true);
  console.log(`Menu reset: ${MENU.length} dishes`);
}

/** Runs on every start: adds new dishes without touching prices or stock set in the admin dashboard. */
export async function addMissingDishes() {
  const before = await Dish.estimatedDocumentCount();
  await syncMenu(false);
  const added = (await Dish.estimatedDocumentCount()) - before;
  if (added) console.log(`Added ${added} new dishes`);
}

export async function ensureAdmin() {
  if (!env.adminEmail || env.adminPassword.length < 8) return;
  // Changing ADMIN_PASSWORD in .env takes effect on the next start. A password changed through
  // "Forgot password" is kept until ADMIN_PASSWORD itself changes again.
  const existing = await User.findOne({ email: env.adminEmail }).select('+passwordHash +envPasswordHash');
  if (existing) {
    const envUnchanged = existing.envPasswordHash && await bcrypt.compare(env.adminPassword, existing.envPasswordHash);
    if (!envUnchanged) {
      const hash = await bcrypt.hash(env.adminPassword, 11);
      existing.passwordHash = hash;
      existing.envPasswordHash = hash;
    }
    if (existing.role !== 'admin') existing.role = 'admin';
    if (existing.isModified()) {
      await existing.save();
      console.log(`Admin account updated for ${env.adminEmail}`);
    }
    return;
  }
  const hash = await bcrypt.hash(env.adminPassword, 11);
  await User.create({ name: 'Admin', email: env.adminEmail, role: 'admin', passwordHash: hash, envPasswordHash: hash });
  console.log(`Admin account created for ${env.adminEmail}`);
}

// `npm run seed` resets the menu and coupons. Users and orders are kept.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await connectDB();
  await seedCatalog();
  await ensureAdmin();
  await mongoose.disconnect();
}
