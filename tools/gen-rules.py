#!/usr/bin/env python3
"""ЭАХС Firebase Realtime Database дүрэм үүсгэгч.

  python3 tools/gen-rules.py   ->  database.rules.json             (эцсийн, хэрэглэгч бүрийн эрхтэй)
                                   database.rules.transition.json  (шилжилтийн үе)

Борлуулалтын апп (`borluulalt`)-ын дүрэм ӨӨРЧЛӨГДӨХГҮЙ.
Үүрэг: eahs/v2/roles/{auth.uid} = {sap, role}. Firebase Auth email = <sap>@eahs.local
"""
import json, os

V2 = "eahs/v2"
ROLE = f"root.child('{V2}/roles/'+auth.uid+'/role').val()"
MYSAP = f"root.child('{V2}/roles/'+auth.uid+'/sap').val()"
# Алба зөвхөн 2: «Оффис» агуулсан нэр → 'Оффис', бусад бүх нэр (хуучин «Оюут баар», «Манлай баар» гэх мэт) → 'Бар'.
# Хадгалсан өгөгдлийг өөрчлөхгүй — дүрэм харьцуулахдаа хөрвүүлнэ (апп-ын albaN()-тай ижил).
def NORM(snap):
    return (f"(({snap}.isString() && ({snap}.val().contains('Оффис') || {snap}.val().contains('оффис') || {snap}.val().contains('ОФФИС')))"
            " ? 'Оффис' : 'Бар')")
MYALBA = NORM(f"root.child('{V2}/users/'+{MYSAP}+'/alba')")
SAME_ALBA_NEW = NORM("newData.child('alba')") + " === " + MYALBA
SAME_ALBA_OLD = NORM("data.child('alba')") + " === " + MYALBA
SV_TPLS = "/^(oyut|manlai)$/"   # v7: зөвхөн 2 маягт; хуучин 6 маягтын бичлэг уншигдана, засагдахгүй (эрүүл ахуйч устгаж болно)
SV_VALIDATE = ("!newData.exists() || (newData.child('tpl').isString() && newData.child('tpl').val().matches(" + SV_TPLS + ")"
               " && newData.child('start').isString() && newData.child('start').val().matches(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)"
               " && newData.child('heseg').val() === (newData.child('tpl').val() === 'oyut' ? 'Оюут' : 'Манлай')"
               " && newData.child('alba').val() === 'Бар')")
# v31: fixes = залруулсан арга хэмжээ («Сайжруулах» мөрт). Ахлах өөрийн албаныхыг бүрэн бичнэ (7 хоногийн бөглөлт);
# апп-д хадгалсны дараа залруулга нэмэхэд олдворыг өөрчлөхгүй (UX). fixes дэд талбаруудыг баталгаажуулна.
SV_FIX_VALIDATE = ("!newData.exists() || (newData.child('text').isString() && newData.child('text').val().length > 0 && newData.child('text').val().length <= 500"
                   " && newData.child('date').isString() && newData.child('date').val().matches(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)"
                   " && newData.child('by').isString() && newData.child('by').val().length <= 80"
                   " && (!newData.child('bySap').exists() || (newData.child('bySap').isString() && newData.child('bySap').val().length <= 40))"
                   " && (!newData.child('at').exists() || (newData.child('at').isString() && newData.child('at').val().length <= 40))"
                   " && (!newData.child('ts').exists() || newData.child('ts').isNumber()))")
SVCHECK_KIDS = {
    "cells": {"$ik": {"$d": {".validate": "$d.matches(/^d[0-6]$/) && newData.isString() && newData.val().matches(/^(ok|imp|no)$/)"}}},
    "notes": {"$ik": {"$d": {".validate": "$d.matches(/^d[0-6]$/) && newData.isString() && newData.val().length <= 200"}}},
    "sign": {"$d": {".validate": "$d.matches(/^d[0-6]$/) && newData.child('by').isString() && newData.child('by').val().length <= 80"}},
    "fixes": {"$ik": {"$d": {".validate": "$d.matches(/^d[0-6]$/) && (" + SV_FIX_VALIDATE + ")"}}}}
HYG = f"(auth != null && {ROLE} === 'hygiene')"
SUP = f"(auth != null && {ROLE} === 'supervisor')"
MGR = f"(auth != null && {ROLE} === 'manager')"
STAFF = f"(auth != null && ({ROLE} === 'hygiene' || {ROLE} === 'supervisor'))"
# v30: менежер бүх нэгжийг уншина (бичихгүй); STAFF_R = ахлах+эрүүл ахуйч+менежер
STAFF_R = f"(auth != null && ({ROLE} === 'hygiene' || {ROLE} === 'supervisor' || {ROLE} === 'manager'))"
MEMBER = f"(auth != null && root.child('{V2}/roles/'+auth.uid+'/role').exists())"
ANY = "auth != null"
OWNQ = f"(auth != null && query.orderByChild === 'sap' && query.equalTo === {MYSAP})"
OWN_CREATE = f"({MEMBER} && !data.exists() && newData.child('sap').val() === {MYSAP})"
ROLE_RE = "/^(worker|supervisor|hygiene|manager)$/"

BORLUULALT = {".read": "auth != null", ".write": "auth != null"}

USER_VALIDATE = ("!newData.exists() || (newData.child('name').isString() && newData.child('role').val().matches(" + ROLE_RE + ")"
                 " && !newData.child('pin').exists() && (!newData.child('uid').exists() || newData.child('uid').isString()))")
HZ_VALIDATE = "!newData.exists() || !newData.child('det').exists() || (newData.child('det').isString() && newData.child('det').val().length <= 1000)"

# Хуучин PIN-ээ мэддэг хэрэглэгч анх нэвтрэхдээ өөрийн үүргийг нэг удаа бичнэ (proof = SHA-256(sap:pin) === users/{sap}/pinHash)
U = f"root.child('{V2}/users/'+newData.child('sap').val()"
SELF_CLAIM = ("(auth != null && auth.uid === $uid && !data.exists() && newData.child('sap').isString()"
              " && auth.token.email === newData.child('sap').val().toLowerCase() + '@eahs.local'"
              f" && {U}+'/pinHash').exists()"
              f" && newData.child('proof').val() === {U}+'/pinHash').val()"
              f" && newData.child('role').val() === {U}+'/role').val())")
# v28: ахлах шинэ ажилтан (worker) нэмж болно — roles/{uid} зөвхөн шинэ, role=worker, users/{sap} ч worker
SUP_ROLE_ADD = (f"({SUP} && !data.exists() && newData.child('role').val() === 'worker'"
                f" && newData.child('sap').isString()"
                f" && root.child('{V2}/users/'+newData.child('sap').val()+'/role').val() === 'worker')")
# v28: ахлах өөрийн албаны шинэ worker бүртгэл үүсгэнэ (overwrite/delete үгүй). Алба хоосон бол Оффис/Бар сонгоно.
SUP_HAS_ALBA = (f"(root.child('{V2}/users/'+{MYSAP}+'/alba').isString()"
                f" && root.child('{V2}/users/'+{MYSAP}+'/alba').val().length > 0)")
SUP_ADD_USER = (f"({SUP} && !data.exists() && newData.exists() && newData.child('role').val() === 'worker'"
                f" && newData.child('alba').isString() && (!{SUP_HAS_ALBA} || {SAME_ALBA_NEW}))")
ROLES = {"$uid": {
    ".read": "auth != null && auth.uid === $uid",
    ".write": f"{HYG} || {SELF_CLAIM} || {SUP_ROLE_ADD}",
    ".validate": "!newData.exists() || (newData.child('sap').isString() && newData.child('role').val().matches(" + ROLE_RE + "))"}}
AUTHGEN = {"$sap": {".read": True, ".write": f"{HYG} || ({SUP} && (!root.child('eahs/v2/users/'+$sap).exists() || root.child('eahs/v2/users/'+$sap+'/role').val() === 'worker'))", ".validate": "!newData.exists() || newData.isString() || newData.isNumber()"}}

HZREF = "newData.parent().parent().child('hazards/'+newData.child('ref').val()+'/risk').val()"
NOTIF_CREATE = (f"(auth != null && !data.exists() && newData.exists() && ("
                f"(newData.child('type').val() === 'hazard' && $id === 'hz_' + newData.child('ref').val() && ({HZREF} === 'Их' || {HZREF} === 'Маш их'))"
                f" || (newData.child('type').val() === 'hygfail' && {STAFF})))"
                # v8: Цагаан дэвтэр / шинжилгээний мэдэгдэл — ахлах зөвхөн өөрийн албаных; давхар үүсгэлтэд (уралдаан) health→health дахин бичиж болно
                f" || (auth != null && newData.exists() && newData.child('type').val() === 'health' && {SUP} && {SAME_ALBA_NEW}"
                f" && (!data.exists() || data.child('type').val() === 'health'))"
                f" || (auth != null && !data.exists() && newData.exists() && newData.child('type').val() === 'fatint' && {SUP} && {SAME_ALBA_NEW})"
                f" || (auth != null && !data.exists() && newData.exists() && newData.child('type').val() === 'infect' && $id === 'inf_' + newData.child('ref').val() && newData.child('bySap').val() === {MYSAP})"
                # v31: ахлах өөрийн албаны svcheck бүх үл нийцлийг залруулсны мэдэгдэл
                f" || (auth != null && newData.exists() && newData.child('type').val() === 'svfix' && {SUP} && {SAME_ALBA_NEW}"
                f" && $id === 'svfix_' + newData.child('ref').val()"
                f" && (!data.exists() || data.child('type').val() === 'svfix'))"
                # v33: ахлах УХААН мэдэгдэл устгасан (шууд бүртгэнэ)
                # v32: ариун цэврийн залруулга дууссан мэдэгдэл
                f" || (auth != null && newData.exists() && newData.child('type').val() === 'hygfix' && {STAFF} && {SAME_ALBA_NEW}"
                f" && $id === 'hygfix_' + newData.child('ref').val()"
                f" && (!data.exists() || data.child('type').val() === 'hygfix'))")
NOTIF_VALIDATE = ("!newData.exists() || (newData.child('type').val().matches(/^(hazard|hygfail|health|lab|fatint|infect|svfix|hygfix)$/) && newData.child('ts').isNumber()"
                  " && newData.child('title').isString() && newData.child('title').val().length <= 200"
                  " && (!newData.child('body').exists() || (newData.child('body').isString() && newData.child('body').val().length <= 300)))")
DATE_RE = "/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/"
# v8: Цагаан дэвтэр / жилийн шинжилгээний сунгалтын түүх (бичлэг бүр тусдаа; зураг нь photos/rn_<id>)
RENEW_VALIDATE = ("!newData.exists() || (newData.child('sap').isString() && newData.child('kind').val().matches(/^(book|exam)$/)"
                  " && newData.child('exp').isString() && newData.child('exp').val().matches(" + DATE_RE + ")"
                  " && (!newData.child('iss').exists() || (newData.child('iss').isString() && newData.child('iss').val().matches(" + DATE_RE + ")))"
                  " && (!newData.child('note').exists() || (newData.child('note').isString() && newData.child('note').val().length <= 300)))")

# v9: Зөвлөмж — эрүүл ахуйч бичнэ; ажилтан зөвхөн өөрт хамаарахыг (бүгд / өөрийн алба / нэрээр) зөвлөмж бүрээр уншина
def ADV_TARGETS(n):
    return (f"({n}.child('target/type').val() === 'all'"
            f" || ({n}.child('target/type').val() === 'alba' && " + NORM(n + ".child('target/alba')") + f" === {MYALBA})"
            f" || {n}.child('target/saps/' + {MYSAP}).exists())")
ADV_VALIDATE = ("!newData.exists() || (newData.child('title').isString() && newData.child('title').val().length > 0 && newData.child('title').val().length <= 200"
                " && newData.child('text').isString() && newData.child('text').val().length <= 5000"
                " && newData.child('date').isString() && newData.child('date').val().matches(" + DATE_RE + ")"
                " && newData.child('target/type').val().matches(/^(all|alba|workers)$/)"
                " && (newData.child('target/type').val() !== 'alba' || newData.child('target/alba').val().matches(/^(Оффис|Бар)$/))"
                " && (!newData.child('prio').exists() || newData.child('prio').val().matches(/^(normal|high|urgent)$/)))")
ADV_IDX_VALIDATE = "!newData.exists() || (newData.child('t').val().matches(/^(all|alba|workers)$/) && newData.child('ts').isNumber())"
ADV_TO_VALIDATE = "!newData.exists() || newData.isNumber() || newData.isBoolean()"
ACK_VALIDATE = ("!newData.exists() || (newData.child('ts').isNumber() && newData.child('at').isString() && newData.child('at').val().length <= 40"
                " && (!newData.child('name').exists() || (newData.child('name').isString() && newData.child('name').val().length <= 100)))")
ADV_NODE = f"root.child('{V2}/advice/' + $id)"
ACK_OWN = f"(auth != null && {MYSAP} === $sap && !data.exists() && newData.exists() && {ADV_NODE}.exists() && " + ADV_TARGETS(ADV_NODE) + ")"
# v9: Цагаан дэвтрийн файл (Storage-гүй, base64) — мэдээлэл wbfiles, агуулга wbdata тусдаа
WB_META_VALIDATE = ("!newData.exists() || (newData.child('sap').isString() && newData.child('name').isString() && newData.child('name').val().length <= 200"
                    " && newData.child('type').val().matches(/^(image\\/(jpeg|png|webp)|application\\/pdf)$/)"
                    " && newData.child('size').isNumber() && newData.child('size').val() <= 1100000"
                    " && (!newData.child('kind').exists() || newData.child('kind').val().matches(/^(book|exam)$/)))")
WB_DATA_VALIDATE = "!newData.exists() || (newData.isString() && newData.val().beginsWith('data:') && newData.val().length <= 1450000)"
# v11: Бүтээгдэхүүний шинжилгээний бичиг — meta labcerts, файл labdata (Storage-гүй base64)
LAB_VALIDATE = ("!newData.exists() || (newData.child('name').isString() && newData.child('name').val().length > 0 && newData.child('name').val().length <= 200"
                " && newData.child('certNo').isString() && newData.child('certNo').val().length > 0 && newData.child('certNo').val().length <= 80"
                " && newData.child('analyzed').isString() && newData.child('analyzed').val().matches(" + DATE_RE + ")"
                " && newData.child('received').isString() && newData.child('received').val().matches(" + DATE_RE + ")"
                " && newData.child('exp').isString() && newData.child('exp').val().matches(" + DATE_RE + ")"
                " && (!newData.child('note').exists() || (newData.child('note').isString() && newData.child('note').val().length <= 500))"
                " && (!newData.child('fileType').exists() || newData.child('fileType').val().matches(/^(image\\/(jpeg|png|webp)|application\\/pdf)$/))"
                " && (!newData.child('fileSize').exists() || (newData.child('fileSize').isNumber() && newData.child('fileSize').val() <= 1100000))"
                " && (!newData.child('fileName').exists() || (newData.child('fileName').isString() && newData.child('fileName').val().length <= 200)))")
LAB_DATA_VALIDATE = WB_DATA_VALIDATE
# v12: Зөвлөмжийн зураг — мэдээлэл advice/{id}/imgs/{iid}, агуулга advimg/{id}/{iid} (JPEG/PNG/WebP dataURL, ~300 КБ шахсан; дээд хязгаар 450 КБ × 4/3)
ADV_IMG_META_VALIDATE = ("!newData.exists() || (newData.child('size').isNumber() && newData.child('size').val() <= 470000"
                         " && (!newData.child('o').exists() || (newData.child('o').isNumber() && newData.child('o').val() >= 0 && newData.child('o').val() <= 3))"
                         " && (!newData.child('w').exists() || newData.child('w').isNumber()) && (!newData.child('h').exists() || newData.child('h').isNumber()))")
ADV_IMG_VALIDATE = "!newData.exists() || (newData.isString() && newData.val().matches(/^data:image\\/(jpeg|png|webp);base64,/) && newData.val().length <= 640000)"

# v19: Нойрны судалгаа
# v21: Ус уух — water/{sap}_{YYYY-MM-DD}; бүх эрх өөрийн sap-аар үүсгэж/шинэчилнэ, эрүүл ахуйч бүгдийг уншина
WATER_WRITE = f"({MEMBER}) && newData.child('sap').val() === {MYSAP} && (!data.exists() || data.child('sap').val() === {MYSAP})"
WATER_VALIDATE = ("!newData.exists() || (newData.child('sap').isString() && newData.child('date').isString() && newData.child('date').val().matches(" + DATE_RE + ")"
    " && $id === newData.child('sap').val() + '_' + newData.child('date').val()"
    " && newData.child('cups').isNumber() && newData.child('cups').val() >= 0 && newData.child('cups').val() <= 50 && newData.child('cups').val() % 1 === 0"
    " && (!newData.child('name').exists() || (newData.child('name').isString() && newData.child('name').val().length <= 100)))")
SLEEP_VALIDATE = ("!newData.exists() || (newData.child('sap').isString() && newData.child('date').isString() && newData.child('date').val().matches(" + DATE_RE + ")"
                  " && (!newData.child('hours').exists() || (newData.child('hours').isNumber() && newData.child('hours').val() >= 0 && newData.child('hours').val() <= 24))"
                  " && (!newData.child('bf').exists() || newData.child('bf').val().matches(/^(Тийм|Үгүй)$/))"
                  " && (!newData.child('food').exists() || (newData.child('food').isString() && newData.child('food').val().length <= 200))"
                  # v26: ажлын байр (хуучин бичлэг/апп-д байхгүй байж болно)
                  " && (!newData.child('loc').exists() || newData.child('loc').val().matches(/^(Оюут бар|Манлай бар|Оффис)$/)))")



# v30: Удирдах ажилтны алжаал ядаргааны үнэлгээ (ярилцлага) — fatint/{id}
FATINT_VALIDATE = ("!newData.exists() || (newData.child('sap').isString() && newData.child('alba').isString()"
                   " && newData.child('fatId').isString() && newData.child('date').isString()"
                   " && newData.child('date').val().matches(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)"
                   " && newData.child('bySap').isString()"
                   " && (!newData.child('status').exists() || newData.child('status').val().matches(/^(done|pending)$/))"
                   " && (!newData.child('level').exists() || newData.child('level').isNumber())"
                   " && (!newData.child('risk').exists() || newData.child('risk').val().matches(/^(Бага|Дунд|Их)$/))"
                   " && (!newData.child('notes').exists() || (newData.child('notes').isString() && newData.child('notes').val().length <= 2000))"
                   " && (!newData.child('brief').exists() || (newData.child('brief').isString() && newData.child('brief').val().length <= 1000))"
                   " && (!newData.child('ctrlExtra').exists() || (newData.child('ctrlExtra').isString() && newData.child('ctrlExtra').val().length <= 1000))"
                   " && (!newData.child('sigWorker').exists() || (newData.child('sigWorker').isString() && newData.child('sigWorker').val().length <= 200000))"
                   " && (!newData.child('sigSup').exists() || (newData.child('sigSup').isString() && newData.child('sigSup').val().length <= 200000)))")
FATINT_WRITE = f"({SUP} && newData.exists() && {SAME_ALBA_NEW} && (!data.exists() || {SAME_ALBA_OLD}))"  # v30: зөвхөн ахлах (өөрийн алба)

# v30: Аюулгүй ажиллагааны шилдэг ажилтан — best/{id}; зураг bestimg/{id} (JPEG dataURL)
BEST_VALIDATE = ("!newData.exists() || (newData.child('sap').isString() && newData.child('period').isString() && newData.child('period').val().matches(/^[0-9]{4}-[0-9]{2}$/)"
                 " && newData.child('name').isString() && newData.child('name').val().length > 0 && newData.child('name').val().length <= 100"
                 " && (!newData.child('reason').exists() || (newData.child('reason').isString() && newData.child('reason').val().length <= 500))"
                 " && (!newData.child('alba').exists() || newData.child('alba').isString())"
                 " && (!newData.child('hasPhoto').exists() || newData.child('hasPhoto').isBoolean()))")
BEST_IMG_VALIDATE = "!newData.exists() || (newData.isString() && newData.val().matches(/^data:image\\/(jpeg|png|webp);base64,/) && newData.val().length <= 640000)"
BEST_WRITE = f"({HYG} || {MGR})"
# v37: ажилтан өөрийн шилдэг шагналыг үзсэн тэмдэг — bestseen/{sap}/{bestId}
BESTSEEN_VALIDATE = ("!newData.exists() || (newData.hasChildren()"
                     " && newData.child('at').isNumber()"
                     " && (!newData.child('period').exists() || (newData.child('period').isString() && newData.child('period').val().matches(/^[0-9]{4}-[0-9]{2}$/)))"
                     " && (!newData.child('name').exists() || (newData.child('name').isString() && newData.child('name').val().length <= 100)))")
BESTSEEN_NODE = {".read": MEMBER,
    "$sap": {".read": f"auth != null && ({MYSAP} === $sap || {HYG} || {MGR})",
             ".write": f"auth != null && {MYSAP} === $sap",
             "$id": {".validate": BESTSEEN_VALIDATE}}}

# v38: «Алдаа мэдээлэх» хүлээн авсан мэдээлэл — bugreports/{id} (api/bug.js сервер = эрүүл ахуйчийн эрхтэй бүртгэл бичнэ), bugimg/{id} (JPEG dataURL)
BUGREP_VALIDATE = ("!newData.exists() || (newData.child('id').isString() && newData.child('desc').isString() && newData.child('desc').val().length <= 2000"
                   " && newData.child('at').isString() && newData.child('at').val().length <= 40"
                   " && newData.child('status').isString() && newData.child('status').val().matches(/^(new|done|rejected|later)$/)"
                   " && (!newData.child('kind').exists() || (newData.child('kind').isString() && newData.child('kind').val().matches(/^(bug|feature)$/)))"
                   " && (!newData.child('fwd').exists() || (newData.child('fwd').isString() && newData.child('fwd').val().length <= 80))"
                   " && (!newData.child('note').exists() || (newData.child('note').isString() && newData.child('note').val().length <= 500))"
                   " && (!newData.child('ts').exists() || newData.child('ts').isNumber()))")
BUGIMG_VALIDATE = "!newData.exists() || (newData.isString() && newData.val().matches(/^data:image\\/jpeg;base64,/) && newData.val().length <= 400000)"


# v22: Web Push захиалга — push/{sap}/{hash}; хэрэглэгч зөвхөн өөрийн sap дор бичнэ/устгана/уншина; эрүүл ахуйч (сервер) бүгдийг уншина/устгана

# v30b: Тээврийн хэрэгсэлийн хяналт — эрүүл ахуйч CRUD.
HYG_OR_MGR = f"(auth != null && ({ROLE} === 'hygiene' || {ROLE} === 'manager'))"
VEH_READ = HYG_OR_MGR  # v30: эрүүл ахуйч + менежер уншина
VEH_PURPOSE_RE = "/^(food|staff|other)$/"
VEH_RESULT_RE = "/^(pass|fail)$/"
VEH_ANS_RE = "/^(Тийм|Үгүй|Хамаарахгүй)$/"
VEH_CHECK_KEYS = "cargo|temp|sep|pest|firstaid|fire|belt|tyre|health|clothes|docs"  # health|clothes|docs: legacy v30 keys still readable/rewritable
VEH_VALIDATE = ("!newData.exists() || (newData.child('date').isString() && newData.child('date').val().matches(" + DATE_RE + ")"
                " && newData.child('time').isString() && newData.child('time').val().length <= 8"
                " && newData.child('plate').isString() && newData.child('plate').val().length > 0 && newData.child('plate').val().length <= 20"
                # v36: vtype/model optional (removed from form; old records may still have them)
                " && (!newData.child('vtype').exists() || (newData.child('vtype').isString() && newData.child('vtype').val().length <= 80))"
                " && (!newData.child('model').exists() || (newData.child('model').isString() && newData.child('model').val().length <= 80))"
                " && newData.child('driver').isString() && newData.child('driver').val().length > 0 && newData.child('driver').val().length <= 100"
                " && (!newData.child('license').exists() || (newData.child('license').isString() && newData.child('license').val().length <= 40))"
                " && newData.child('purpose').val().matches(" + VEH_PURPOSE_RE + ")"
                " && newData.child('result').val().matches(" + VEH_RESULT_RE + ")"
                " && newData.child('signature').isString() && newData.child('signature').val().beginsWith('data:image/') && newData.child('signature').val().length <= 400000"
                " && (!newData.child('notes').exists() || (newData.child('notes').isString() && newData.child('notes').val().length <= 800))"
                " && (!newData.child('photos').exists() || newData.child('photos').hasChildren())"
                " && newData.child('by').isString() && newData.child('by').val().length <= 100"
                " && newData.child('ts').isNumber())")
VEH_CHECK_VALIDATE = ("!newData.exists() || (newData.child('v').val().matches(" + VEH_ANS_RE + ")"
                      " && (!newData.child('note').exists() || (newData.child('note').isString() && newData.child('note').val().length <= 200)))")
VEH_PHOTO_VALIDATE = "!newData.exists() || (newData.isString() && newData.val().matches(/^data:image\\/(jpeg|png|webp);base64,/) && newData.val().length <= 640000)"

PUSH_VALIDATE = ("!newData.exists() || ($h.matches(/^[0-9a-f]{16,64}$/)"
    " && newData.child('endpoint').isString() && newData.child('endpoint').val().beginsWith('https://') && newData.child('endpoint').val().length <= 1000"
    " && newData.child('keys/p256dh').isString() && newData.child('keys/p256dh').val().length <= 200"
    " && newData.child('keys/auth').isString() && newData.child('keys/auth').val().length <= 100"
    " && newData.child('ts').isNumber()"
    " && (!newData.child('ua').exists() || (newData.child('ua').isString() && newData.child('ua').val().length <= 300)))")
PUSH_NODE = {".write": HYG, "_sent": {"$k": {".validate": "newData.isString() && newData.val().length <= 20"}}, "$sap": {".read": f"auth != null && {MYSAP} === $sap",
                                     "$h": {".write": f"{MEMBER} && {MYSAP} === $sap", ".validate": PUSH_VALIDATE}}}

def strict():
    return {"rules": {"borluulalt": BORLUULALT, "eahs": {"v2": {
        ".read": f"{HYG} || {MGR}",
        "_meta": {".write": f"{HYG} && !data.exists()"},
        "roles": ROLES,
        "authgen": AUTHGEN,
        "users": {
            ".read": STAFF_R,
            "$sap": {
                ".read": f"auth != null && {MYSAP} === $sap",
                ".write": f"{HYG} || {SUP_ADD_USER}",
                ".validate": USER_VALIDATE,
                "uid": {".write": f"auth != null && {MYSAP} === $sap && !data.exists() && newData.val() === auth.uid"},
                "pinHash": {".write": f"auth != null && {MYSAP} === $sap && !newData.exists()"},
                "mustChange": {".write": f"auth != null && {MYSAP} === $sap"}}},
        "settings": {".read": MEMBER, ".write": HYG},
        "uhaan": {".read": f"{STAFF_R} || {OWNQ}", ".indexOn": ["sap"], ".write": HYG,
                  "$id": {".write": f"({SUP} && data.exists() && {SAME_ALBA_OLD}) || {OWN_CREATE}"}},  # v14: ахлах өөрийн албаны УХААН-ыг устгаж болно
        # v26/v30: ахлах+менежер ядаргаа уншина; гишүүн бүр өөрийн sap-аар шинээр үүсгэнэ
        "fatigue": {".read": f"{STAFF_R} || {OWNQ}", ".indexOn": ["sap"], ".write": HYG, "$id": {".write": OWN_CREATE}},
        "infect": {".read": f"{HYG} || {OWNQ}", ".indexOn": ["sap"], ".write": HYG, "$id": {".write": OWN_CREATE}},
        # v19: Нойрны чанарын судалгаа — ажилтан өөрийн sap-аар шинээр үүсгэнэ/уншина; эрүүл ахуйч бүгдийг уншина/устгана
        "sleep": {".read": f"{HYG} || {OWNQ}", ".indexOn": ["sap"], ".write": HYG, "$id": {".write": OWN_CREATE, ".validate": SLEEP_VALIDATE}},
        "water": {".read": f"{HYG} || {OWNQ}", ".indexOn": ["sap", "date"], ".write": HYG, "$id": {".write": WATER_WRITE, ".validate": WATER_VALIDATE}},
        "push": PUSH_NODE,
        "roster": {".read": MEMBER, ".write": HYG},
        "hygcheck": {".read": MEMBER, ".write": HYG,
            "$id": {".write": f"{SUP} && newData.exists() && {SAME_ALBA_NEW} && (!data.exists() || {SAME_ALBA_OLD})",
                    "rows": {"$rk": {
                        "sign": {".write": f"auth != null && {MYSAP} !== null && newData.parent().child('sap').val() === {MYSAP}"},
                        "signAt": {".write": f"auth != null && {MYSAP} !== null && newData.parent().child('sap').val() === {MYSAP}"},
                        # v32: үл нийцэл бүрийн залруулга (ci = 0..6)
                        "fixes": {"$ci": {".validate": "$ci.matches(/^[0-6]$/) && (" + SV_FIX_VALIDATE + ")"}}}}}},
        "hazards": {".read": STAFF_R, ".write": HYG,
            "$id": {".write": f"({SUP} && data.exists() && newData.exists()) || ({ANY} && !data.exists() && newData.child('status').val() === 'Шинэ')",
                    ".validate": HZ_VALIDATE}},
        "photos": {".read": STAFF_R, ".write": HYG,
            "$id": {".write": f"{ANY} && !data.exists() && newData.parent().parent().child('hazards/'+$id).exists()"}},
        "notifs": {".read": STAFF_R, ".write": HYG, "$id": {".write": NOTIF_CREATE, ".validate": NOTIF_VALIDATE}},
        # Сунгалтын түүх: эрүүл ахуйч бичнэ; ахлах уншина; ажилтан зөвхөн өөрийнхөө (sap-аар query)
        "renew": {".read": f"{STAFF_R} || {OWNQ}", ".indexOn": ["sap"], ".write": HYG, "$id": {".validate": RENEW_VALIDATE}},
        # Зөвлөмж: эрүүл ахуйч бичнэ; ахлах уншина; ажилтан зөвхөн өөрт хамаарахыг (устсан бол хоосныг) уншина
        "advice": {".read": STAFF_R, ".write": HYG, "$id": {".read": f"{MEMBER} && (!data.exists() || " + ADV_TARGETS("data") + ")", ".validate": ADV_VALIDATE,
                                                      "imgs": {"$iid": {".validate": ADV_IMG_META_VALIDATE}}}},
        "adviceIdx": {".read": MEMBER, ".write": HYG, "$id": {".validate": ADV_IDX_VALIDATE}},
        "adviceTo": {".write": HYG, "$sap": {".read": f"auth != null && {MYSAP} === $sap", "$id": {".validate": ADV_TO_VALIDATE}}},
        # Танилцсан: ажилтан зөвхөн өөрийн sap дор, өөрт хамаарах зөвлөмжид нэг удаа; эрүүл ахуйч уншина/устгана
        "adviceAck": {".write": HYG, "$sap": {".read": f"auth != null && {MYSAP} === $sap", "$id": {".write": ACK_OWN, ".validate": ACK_VALIDATE}}},
        # Зөвлөмжийн зураг: эрүүл ахуйч бичнэ; ахлах уншина; ажилтан зөвхөн өөрт хамаарах (одоо байгаа) зөвлөмжийн зургийг уншина
        "advimg": {".read": STAFF_R, ".write": HYG, "$id": {".read": f"{MEMBER} && {ADV_NODE}.exists() && " + ADV_TARGETS(ADV_NODE),
                                                          "$iid": {".validate": ADV_IMG_VALIDATE}}},
        # Цагаан дэвтрийн файл: эрүүл ахуйч бичнэ, эрүүл ахуйч + ахлах уншина (сунгалтын зурагтай адил)
        "wbfiles": {".read": STAFF_R, ".indexOn": ["sap"], ".write": HYG, "$id": {".validate": WB_META_VALIDATE}},
        "wbdata": {".read": STAFF_R, ".write": HYG, "$id": {".validate": WB_DATA_VALIDATE}},
        # Бүтээгдэхүүний шинжилгээ: эрүүл ахуйч бичнэ; ахлах+менежер уншина
        "labcerts": {".read": STAFF_R, ".write": HYG, "$id": {".validate": LAB_VALIDATE}},
        "labdata": {".read": STAFF_R, ".write": HYG, "$id": {".validate": LAB_DATA_VALIDATE}},
        # v30: Тээврийн хяналт — эрүүл ахуйч CRUD; менежер уншина (VEH_READ=HYG||MGR)
        "vehicles": {".read": VEH_READ, ".write": HYG, ".indexOn": ["date", "plate"],
            "$id": {".validate": VEH_VALIDATE,
                    "checks": {"$ck": {".validate": "$ck.matches(/^(" + VEH_CHECK_KEYS + ")$/) && (" + VEH_CHECK_VALIDATE + ")"}},
                    "photos": {"$i": {".validate": VEH_PHOTO_VALIDATE}}}},
        # Ахлахын хяналтын хуудас: эрүүл ахуйч + ахлах + менежер уншина; ахлах зөвхөн өөрийн албаных (устгахгүй); эрүүл ахуйч бүгд
        "svcheck": {".read": STAFF_R, ".write": HYG,
            "$id": {".write": f"{SUP} && newData.exists() && {SAME_ALBA_NEW} && (!data.exists() || {SAME_ALBA_OLD})",
                    ".validate": SV_VALIDATE, **SVCHECK_KIDS}},
        # v30: шилдэг ажилтан — бүх гишүүн уншина; эрүүл ахуйч+менежер бичнэ; устгахыг апп эрүүл ахуйчаар хязгаарлана
        "best": {".read": MEMBER, ".indexOn": ["period", "sap"], ".write": BEST_WRITE, "$id": {".validate": BEST_VALIDATE}},
        "bestimg": {".read": MEMBER, ".write": BEST_WRITE, "$id": {".validate": BEST_IMG_VALIDATE}},
        "bestseen": BESTSEEN_NODE,
        # v30: ахлахын ядаргааны ярилцлага — ахлах өөрийн албаныхыг бичнэ; эрүүл ахуйч+менежер уншина
        "fatint": {".read": STAFF_R, ".indexOn": ["sap", "fatId", "alba"], ".write": False, "$id": {".write": FATINT_WRITE, ".validate": FATINT_VALIDATE}},
        # v38: алдааны мэдээлэл — зөвхөн эрүүл ахуйч (api/bug.js-ийн сервер бүртгэл бас эрүүл ахуйч) уншина/бичнэ
        "bugreports": {".read": HYG, ".indexOn": ["ts"], ".write": HYG, "$id": {".validate": BUGREP_VALIDATE}},
        "bugimg": {".read": HYG, ".write": HYG, "$id": {".validate": BUGIMG_VALIDATE}},
        "$other": {".write": False}}}}}

def transition():
    """Одоогийн (нэргүй auth != null) дүрэм + шинэ зангилаа. roles/authgen нь эхнээсээ хатуу (эрх булаахаас сэргийлнэ)."""
    w = {".write": ANY}
    return {"rules": {"borluulalt": BORLUULALT, "eahs": {"v2": {
        ".read": ANY,
        "_meta": {".write": f"{ANY} && !data.exists()"},
        "roles": ROLES,
        "authgen": AUTHGEN,
        "users": {"$sap": {".write": ANY, ".validate": USER_VALIDATE}},
        "settings": {".write": ANY},
        "uhaan": {".indexOn": ["sap"], "$id": w}, "fatigue": {".indexOn": ["sap"], "$id": w}, "infect": {".indexOn": ["sap"], "$id": w},
        "roster": {"$id": w}, "hygcheck": {"$id": w},
        "push": PUSH_NODE,
        "sleep": {".indexOn": ["sap"], "$id": {".write": ANY, ".validate": SLEEP_VALIDATE}},
        "water": {".indexOn": ["sap", "date"], "$id": {".write": ANY, ".validate": WATER_VALIDATE}},
        "hazards": {"$id": {".write": ANY, ".validate": HZ_VALIDATE}},
        "photos": {"$id": w},
        "notifs": {"$id": {".write": ANY, ".validate": NOTIF_VALIDATE}},
        "renew": {".indexOn": ["sap"], "$id": {".write": ANY, ".validate": RENEW_VALIDATE}},
        "advice": {"$id": {".write": ANY, ".validate": ADV_VALIDATE, "imgs": {"$iid": {".validate": ADV_IMG_META_VALIDATE}}}},
        "advimg": {"$id": {".write": ANY, "$iid": {".validate": ADV_IMG_VALIDATE}}},
        "adviceIdx": {"$id": {".write": ANY, ".validate": ADV_IDX_VALIDATE}},
        "adviceTo": {"$sap": {"$id": {".write": ANY, ".validate": ADV_TO_VALIDATE}}},
        "adviceAck": {"$sap": {"$id": {".write": ANY, ".validate": ACK_VALIDATE}}},
        "wbfiles": {".indexOn": ["sap"], "$id": {".write": ANY, ".validate": WB_META_VALIDATE}},
        "wbdata": {"$id": {".write": ANY, ".validate": WB_DATA_VALIDATE}},
        "labcerts": {"$id": {".write": ANY, ".validate": LAB_VALIDATE}},
        "labdata": {"$id": {".write": ANY, ".validate": LAB_DATA_VALIDATE}},
        "vehicles": {"$id": {".write": ANY, ".validate": VEH_VALIDATE,
            "checks": {"$ck": {".validate": "$ck.matches(/^(" + VEH_CHECK_KEYS + ")$/) && (" + VEH_CHECK_VALIDATE + ")"}},
            "photos": {"$i": {".validate": VEH_PHOTO_VALIDATE}}}},
        "svcheck": {"$id": {".write": ANY, ".validate": SV_VALIDATE, **SVCHECK_KIDS}},
        "best": {"$id": {".write": ANY, ".validate": BEST_VALIDATE}},
        "bestimg": {"$id": {".write": ANY, ".validate": BEST_IMG_VALIDATE}},
        "bestseen": {"$sap": {"$id": {".write": ANY, ".validate": BESTSEEN_VALIDATE}}},
        "fatint": {"$id": {".write": ANY, ".validate": FATINT_VALIDATE}},
        "bugreports": {".read": HYG, ".write": HYG, "$id": {".validate": BUGREP_VALIDATE}},
        "bugimg": {".read": HYG, ".write": HYG, "$id": {".validate": BUGIMG_VALIDATE}},
        "$other": {".write": False}}}}}

if __name__ == "__main__":
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for name, r in [("database.rules.json", strict()), ("database.rules.transition.json", transition())]:
        with open(os.path.join(here, name), "w", encoding="utf-8") as f:
            json.dump(r, f, ensure_ascii=False, indent=2); f.write("\n")
        print("wrote", name)
    # merged = strict (борлуулалт + eahs нэгтгэсэн)
    import shutil
    shutil.copyfile(os.path.join(here, "database.rules.json"), os.path.join(here, "database.rules.merged.json"))
    print("wrote database.rules.merged.json")
