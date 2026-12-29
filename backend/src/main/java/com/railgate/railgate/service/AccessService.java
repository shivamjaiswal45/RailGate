package com.railgate.railgate.service;

import com.railgate.railgate.entity.Crossing;
import com.railgate.railgate.entity.User;
import com.railgate.railgate.exception.ApiException;
import com.railgate.railgate.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AccessService {

    private final UserRepository userRepo;

    public User currentUser(String email) {
        return userRepo.findByEmail(email).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    /** Admins manage everything. Operators manage only the crossings assigned to them. */
    public void assertCanManage(String email, Crossing crossing) {
        User u = currentUser(email);
        if (u.getRole() == User.Role.ADMIN) return;
        if (u.getRole() == User.Role.OPERATOR
                && crossing.getOperator() != null
                && crossing.getOperator().getId().equals(u.getId())) return;
        throw ApiException.forbidden("You are not assigned to this crossing");
    }
}
