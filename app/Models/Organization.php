<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Organization extends Model
{
    protected $fillable = [
        'url',
        'name',
        'rating',
        'ratings_count',
        'reviews_count',
        'status',
        'error_message',
    ];

    public function reviews()
    {
        return $this->hasMany(Review::class);
    }
}
