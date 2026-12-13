import test from "node:test";
import assert from "node:assert/strict";
import {matches} from "../src/lib/personnel.ts";
import {safeReturnTo} from "../src/lib/returnTo.ts";
test("personnel search handles Arabic keyboard, joiners and both digit sets",()=>{
 const person={name:"علی کریمی",position:"برنامه‌نویس",code:"01234",status:"فعال"};
 for(const q of ["علي كريمي","برنامه نویس","۰۱۲","٢٣٤","فعال"])assert.ok(matches(person,q));
 assert.equal(matches(person,"other"),false);
});
test("shared paths preserve login but reject malformed destinations",()=>{
 const path="/shared/01234567-abcd-0123-4567-123456789abc";
 assert.equal(safeReturnTo(path),path);
 assert.equal(safeReturnTo(path+"?url=other"),"/");
});
