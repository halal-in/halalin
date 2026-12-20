<?php

use App\Http\Controllers\Cv\CvDraftController;
use App\Http\Controllers\Cv\CvVisibilityController;
use App\Http\Middleware\EnsurePrivateCvAuthor;
use App\Http\Middleware\PrivateCvVisibilityJson;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', EnsurePrivateCvAuthor::class, 'cache.headers:private;no_store'])->group(function (): void {
    Route::get('/cv/draft', [CvDraftController::class, 'edit'])->name('cv.edit');
    Route::put('/cv/draft', [CvDraftController::class, 'update'])->name('cv.update');
});

Route::middleware([PrivateCvVisibilityJson::class, 'auth', 'verified'])->group(function (): void {
    Route::put('/cv/publication', [CvVisibilityController::class, 'publication'])->name('cv.publication');
    Route::get('/cv/visibility', [CvVisibilityController::class, 'edit'])->name('cv.visibility.edit');
    Route::put('/cv/visibility', [CvVisibilityController::class, 'update'])->name('cv.visibility.update');
});
