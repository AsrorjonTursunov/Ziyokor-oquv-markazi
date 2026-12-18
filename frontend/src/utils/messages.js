// Confirmation texts shared by list and detail pages.

/** Deleting a teacher keeps their groups, without a teacher. */
export const teacherDeleteMessage = (t) =>
  `${t.fullName} ro‘yxatdan o‘chiriladi.${t.groupCount ? ` ${t.groupCount} ta guruh o‘qituvchisiz qoladi — ularga yangi o‘qituvchi tayinlang.` : ''} Ishdan ketgan bo‘lsa, “Nofaol” holati ham yetarli.`

/** Only groups without any member or attendance history can be deleted. */
export const groupDeleteMessage = (g) =>
  `“${g.name}” guruhi o‘chiriladi. Guruhda o‘quvchilar yoki davomat tarixi bo‘lsa, o‘chirib bo‘lmaydi — uni “Tugagan” holatiga o‘tkazing.`

/** Only students without payments can be deleted. */
export const studentDeleteMessage = (s) =>
  `${s.fullName} va uning davomati, natijalari hamda oylik hisoblari o‘chiriladi. To‘lov qilgan o‘quvchini o‘chirib bo‘lmaydi — uni “Nofaol” qiling.`
