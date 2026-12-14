// Ảnh mock dùng URL ngoài để không bundle asset local vào source.
export const mockDishImages = {
  friedChicken: 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?auto=format&fit=crop&w=800&q=80',
  crabCake: 'https://images.pexels.com/photos/17321095/pexels-photo-17321095.jpeg?auto=compress&cs=tinysrgb&w=800',
  shrimpCocktail: 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&q=80',
  fishWithGarlic: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&q=80',
  searedShrimp: 'https://images.unsplash.com/photo-1559737558-2f5a35f4523b?auto=format&fit=crop&w=800&q=80',
  shakingBeef: 'https://images.pexels.com/photos/34429557/pexels-photo-34429557.jpeg?auto=compress&cs=tinysrgb&w=800',
  seafoodNoodles: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=800&q=80',
  friedRice: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
  springRolls: 'https://images.pexels.com/photos/34623149/pexels-photo-34623149.jpeg?auto=compress&cs=tinysrgb&w=800',
  threeColorDessert:
    'https://images.pexels.com/photos/36905211/pexels-photo-36905211.jpeg?auto=compress&cs=tinysrgb&w=800',
  peachTea: 'https://images.pexels.com/photos/33573170/pexels-photo-33573170.jpeg?auto=compress&cs=tinysrgb&w=800',
  watermelonJuice:
    'https://images.pexels.com/photos/11009208/pexels-photo-11009208.jpeg?auto=compress&cs=tinysrgb&w=800',
} as const

export const mockDishImageFallback =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'

export const mockPaymentQrUrl =
  'https://api.qrserver.com/v1/create-qr-code/?size=320x320&color=0-0-0&bgcolor=255-255-255&data=SEATLY-DEMO%7CVCB%7C0123456789%7C245000'
