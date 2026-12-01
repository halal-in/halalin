<?php

use App\Http\Controllers\Cv\CvDraftController;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', EnsurePrivateCvAuthor::class, 'cache.headers:private;no_store'])->group(function (): void {
    Route::get('/cv/draft', [CvDraftController::class, 'edit'])->name('cv.edit');
    Route::put('/cv/draft', [CvDraftController::class, 'update'])->name('cv.update');
});
