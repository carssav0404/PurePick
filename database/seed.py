from pathlib import Path
import sqlite3, csv
root = Path(__file__).parent
db = root / "purepick-dummy.sqlite"
# Category, icon, sizes, base price in sen, carbs, sugar, protein, fat, sodium, variants
groups = [
 ("Dairy",0x1F95B,"250ml 500ml 1L",235,5,4,3,3,45,"Fresh Milk|Low Fat Milk|Lactose Free Milk|Chocolate Milk|Strawberry Milk"),
 ("Water Drinks",0x1F4A7,"330ml 600ml 1.5L",100,0,0,0,0,5,"Spring Water|Mineral Water|Sparkling Water|Still Water|Filtered Water"),
 ("Tea Drinks",0x1F375,"250ml 500ml 1L",190,6,5,0,0,10,"Lemon Tea|Peach Tea|Jasmine Tea|Green Tea|Oolong Tea"),
 ("Fruit Drinks",0x1F9C3,"200ml 400ml 1L",210,12,10,0,0,12,"Mango Juice|Apple Juice|Guava Juice|Orange Juice|Lychee Juice"),
 ("Plant Drinks",0x1F331,"250ml 500ml 1L",310,7,3,3,2,60,"Soy Drink|Oat Drink|Almond Drink|Rice Drink|Coconut Drink"),
 ("Rice",0x1F35A,"500g 1kg 2kg",380,78,0,7,1,4,"Basmati Rice|Brown Rice|Jasmine Rice|Red Rice|White Rice"),
 ("Noodles",0x1F35C,"100g 200g 400g",160,65,2,10,5,500,"Rice Noodles|Wheat Noodles|Egg Noodles|Udon|Ramen"),
 ("Bread",0x1F35E,"200g 400g 600g",250,47,4,9,4,380,"Wholemeal Bread|White Bread|Rye Bread|Seeded Loaf|Oat Bread"),
 ("Cereal",0x1F963,"150g 300g 450g",490,67,9,10,6,80,"Corn Flakes|Rolled Oats|Muesli|Chocolate Puffs|Honey Granola"),
 ("Biscuits",0x1F36A,"100g 200g 300g",275,66,18,6,19,330,"Butter Cookies|Oat Biscuits|Cocoa Cookies|Cream Crackers|Digestive Biscuits"),
 ("Nuts",0x1F95C,"50g 100g 200g",390,22,4,21,46,90,"Peanuts|Almonds|Cashews|Pistachios|Mixed Nuts"),
 ("Beans",0x1FAD8,"200g 400g 800g",330,21,2,8,1,210,"Black Beans|Red Beans|Chickpeas|White Beans|Green Peas"),
 ("Frozen",0x1F966,"250g 500g 1kg",450,9,3,3,1,35,"Frozen Corn|Frozen Broccoli|Mixed Vegetables|Frozen Carrots|Frozen Spinach"),
 ("Sauces",0x1F336,"150g 300g 600g",290,24,15,2,1,850,"Chilli Sauce|Tomato Sauce|Soy Sauce|Pepper Sauce|Sweet Chilli Sauce"),
 ("Household",0x1F9FC,"500ml 1L 2L",550,0,0,0,0,0,"Dish Soap|Floor Cleaner|Laundry Liquid|Fabric Softener|Hand Wash")
]
brands = ["Demo Padi","Demo Rimba","Demo Luma","Demo Bayu"]
fields = next(csv.reader((root.parent/"products-template.csv").read_text(encoding="utf-8-sig").splitlines()))
rows = []
for group, (cat,icon,sizes,base,carbs,sugar,protein,fat,sodium,names) in enumerate(groups):
    for variant,name in enumerate(names.split("|")):
        for brand,b in enumerate(brands):
            i = len(rows)+1
            size = (brand+variant)%3
            price = round(base * [1,1.82,3.22][size] * (1+.05*brand+.03*variant))/100
            row = dict(id=i,b=b,n=name,c=cat,s=sizes.split()[size],p=price,
                st="out" if i%10==0 else "low" if i%5==0 else "in",
                aisle="A%02d"%(group+1),e=chr(icon),img=None,ing=None,halal=None,
                eco="ABC"[(variant+brand+group)%3],company=b+" Test Co",
                origin=["Malaysia","Thailand","Indonesia","Malaysia"][brand],
                made=["Malaysia","Thailand","Indonesia","Malaysia"][brand],
                umkm=brand==0,source="SYNTHETIC - TEST ONLY",
                lactose=variant!=2 if cat=="Dairy" else None)
            if cat!="Household":
                su=round(sugar*(0.5+0.25*brand),1)
                ca=round(carbs-sugar+su,1)
                row.update(su=su,ca=ca,pro=protein,fat=fat,na=sodium,kcal=round(4*(ca+protein)+9*fat))
            rows.append(row)
assert len({(r["b"],r["n"],r["s"]) for r in rows})==300
with sqlite3.connect(db) as con:
    con.execute("begin")
    con.execute("drop table if exists products")
    types = {k:"real" for k in "p su ca kcal na fat pro".split()}
    types.update(umkm="integer",lactose="integer")
    con.execute("create table products(id integer primary key,"+",".join(k+" "+types.get(k,"text") for k in fields)+")")
    con.executemany("insert into products values ("+",".join("?" for _ in range(len(fields)+1))+")",
                    [[r.get(k) for k in ["id"]+fields] for r in rows])
    print(con.execute("select st,count(*) from products group by st").fetchall())
with (root/"products-dummy.csv").open("w",encoding="utf-8",newline="") as f:
    writer=csv.DictWriter(f,fields,extrasaction="ignore")
    writer.writeheader()
    writer.writerows(rows)
