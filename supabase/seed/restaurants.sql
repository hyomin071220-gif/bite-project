-- supabase/seed/restaurants.sql
-- 30 demo restaurants in Seoul (Sinchon/Daeheung, Hongdae/Yeonnam, Seongsu, Gangnam).
-- Coordinates and addresses: OpenStreetMap data, © OpenStreetMap contributors,
-- available under the Open Database License (ODbL): https://www.openstreetmap.org/copyright
-- The OSM element for each row is noted in a comment.
-- Safe to run more than once: rows that already exist (same name + branch) are skipped.

insert into public.restaurants
  (name, name_local, branch_name, address, neighborhood, latitude, longitude, cuisine)
select v.name, v.name_local, v.branch_name, v.address, v.neighborhood, v.latitude, v.longitude, v.cuisine
from (values
  ('Kim Sukseong', '김숙성', 'Daeheung Main', '서울특별시 마포구 광성로6길 14', 'Daeheung', 37.549195, 126.938343, 'korean BBQ'), -- osm node/13946954908
  ('Bored & Hungry', '보어드앤헝그리', 'Mapo', '서울특별시 마포구 광성로6길 36', 'Daeheung', 37.548324, 126.939040, 'burger'), -- osm way/533775968 (building at this address)
  ('Menya Yoshi', '멘야요시', null, '서울특별시 마포구 광성로 31-1', 'Daeheung', 37.549960, 126.936606, 'ramen'), -- osm node/13946953839
  ('Jigeum Sikdang Jecheol Ssambap', '지금식당 제철쌈밥', 'Mapo', '서울특별시 마포구 백범로 112-1', 'Daeheung', 37.546893, 126.943706, 'korean'), -- osm node/13946953926
  ('Jeongdeun Geureut', '정든그릇', null, '서울특별시 마포구 독막로 239', 'Daeheung', 37.547013, 126.940218, 'korean'), -- osm node/13946953449
  ('Menji', '멘지', 'Sinchon', '서울특별시 서대문구 연세로9길 8', 'Sinchon', 37.558582, 126.936454, 'japanese'), -- osm node/13204266645
  ('James Chicago Pizza', '제임스시카고피자', 'Sinchon', '서울특별시 서대문구 연세로11길 12', 'Sinchon', 37.559022, 126.936221, 'pizza'), -- osm node/13204266641
  ('Kong Bul', '콩불', 'Hongdae', '서울특별시 마포구 어울마당로 118', 'Hongdae', 37.555075, 126.923350, 'korean'), -- osm node/3949311381
  ('Don Soo Baek', '돈수백', 'Hongdae', '서울특별시 마포구 홍익로6길 56', 'Hongdae', 37.556393, 126.924448, 'korean (pork soup)'), -- osm node/4324593291
  ('Kkin Kkin', '낀낀', null, '서울특별시 마포구 독막로3길 7', 'Hongdae', 37.548795, 126.916412, 'thai'), -- osm node/12074727678
  ('Pizza Pio', '피자피오', null, '서울특별시 마포구 연남로5길 35', 'Yeonnam', 37.561291, 126.920197, 'pizza'), -- osm node/5679166040
  ('Bonjour, Babsang', '봉쥬르밥상', null, '서울특별시 마포구 성미산로26길 37', 'Yeonnam', 37.562299, 126.923424, 'korean'), -- osm node/7244951613
  ('566 Ramen', '566라멘', null, '서울특별시 마포구 연남로3길 33', 'Yeonnam', 37.560582, 126.920868, 'ramen'), -- osm node/11425341919
  ('Sweet Sour Salt', null, null, '서울특별시 마포구 연남로5길 19', 'Yeonnam', 37.561815, 126.921031, 'sandwich'), -- osm node/12192196488
  ('Gidae Yeonnam', '기대, 연남', null, '서울특별시 마포구 동교로38길 33-9', 'Yeonnam', 37.561541, 126.925883, 'korean'), -- osm node/6645844486
  ('Qua', '꾸아', 'Seoul Forest Stn.', '서울특별시 성동구 왕십리로 94-2', 'Seongsu', 37.546152, 127.044880, 'vietnamese'), -- osm node/10617258515
  ('YUKTA', '육타', null, '서울특별시 성동구 왕십리로 58', 'Seongsu', 37.542487, 127.045260, 'korean'), -- osm node/11648224494
  ('Somunnan Seongsu Gamjatang', '소문난성수감자탕', null, '서울특별시 성동구 연무장길 45', 'Seongsu', 37.543045, 127.054459, 'korean'), -- osm node/5001705821
  ('Menya Konoha', '멘야코노하', 'Seongsu', '서울특별시 성동구 왕십리로4길 10-1', 'Seongsu', 37.545642, 127.045897, 'japanese'), -- osm node/11406453428
  ('Moreumeuro', '모르므로', null, '서울특별시 성동구 연무장길 17', 'Seongsu', 37.543766, 127.051470, 'italian'), -- osm node/10722873418
  ('Yuhyangso', '유향소', null, '서울특별시 성동구 광나루로 248-1', 'Seongsu', 37.548884, 127.057208, 'chinese'), -- osm node/12074583257
  ('Neungdong Minari', '능동미나리', 'Seongsu', '서울특별시 성동구 연무장길 42', 'Seongsu', 37.542763, 127.053968, 'korean noodles'), -- osm node/11763907570
  ('Jangkkobang', '장꼬방', null, '서울특별시 서초구 강남대로61길 27', 'Gangnam', 37.498344, 127.023748, 'dessert'), -- osm node/3112617170
  ('Brick Oven New York Pizza', null, 'Gangnam', '서울특별시 강남구 강남대로102길 31', 'Gangnam', 37.503097, 127.027778, 'pizza'), -- osm node/5498276621
  ('Dos Tacos', '도스타코스', 'Gangnam Stn.', null, 'Gangnam', 37.502758, 127.024311, 'mexican'), -- osm node/11889283085
  ('Emoi', '에머이', null, '서울특별시 강남구 테헤란로2길 27', 'Gangnam', 37.496590, 127.029565, 'vietnamese'), -- osm node/5224435423
  ('Kenzo Ramen', '겐조라멘', 'Gangnam', '서울특별시 서초구 강남대로 455', 'Gangnam', 37.502697, 127.024298, 'ramen'), -- osm node/12061684185
  ('Gwangsu Yukhoe', '광수육회', 'Nonhyeon', '서울특별시 강남구 강남대로120길 11', 'Gangnam', 37.507273, 127.024394, 'korean'), -- osm node/12074424562
  ('Stella Tteokbokki', '스텔라떡볶이', 'Gangnam Nonhyeon', '서울특별시 강남구 강남대로120길 18', 'Gangnam', 37.507205, 127.024987, 'tteokbokki'), -- osm node/12074443001
  ('Kim Chunbae The Private', '김춘배 더 프라이빗', 'Gangnam', '서울특별시 강남구 강남대로100길 13', 'Gangnam', 37.501815, 127.027141, 'korean BBQ') -- osm node/12074454819
) as v (name, name_local, branch_name, address, neighborhood, latitude, longitude, cuisine)
where not exists (
  select 1 from public.restaurants r
  where r.name = v.name
    and r.branch_name is not distinct from v.branch_name
);
